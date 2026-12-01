import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    revalidatePathMock,
    canManageConcessionMock,
    getConcessionMock,
    createConcessionPublicationMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageConcessionMock: vi.fn(),
    getConcessionMock: vi.fn(),
    createConcessionPublicationMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: {
        canManageConcession: canManageConcessionMock,
    },
}));

vi.mock("@/modules/concessions/features/concession", () => ({
    getConcession: getConcessionMock,
}));

vi.mock(
    "../../application/create-concession-publication/create-concession-publication",
    () => ({
        createConcessionPublication: createConcessionPublicationMock,
    }),
);

const { createConcessionPublicationAction } = await import(
    "../../application/create-concession-publication/create-concession-publication.action"
);

const concessionId = createUuid();
const concedentOrganizationId = createUuid();
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createConcessionPublicationAction", () => {
    describe("success", () => {
        it("creates the publication for the concession and revalidates the concession layout", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            const created = success({ concessionPublicationId: createUuid() });
            createConcessionPublicationMock.mockResolvedValue(created);

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(getConcessionMock).toHaveBeenCalledWith(concessionId);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(createConcessionPublicationMock).toHaveBeenCalledWith({
                concession,
                regime: null,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${concessionId}`,
                "layout",
            );
            expect(result).toBe(created);
        });

        it("passes the regime the officer chose to the use case", async () => {
            // Arrange
            const regime = ConcessionNoticeRegime.Light;
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            createConcessionPublicationMock.mockResolvedValue(
                success({ concessionPublicationId: createUuid() }),
            );

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
                regime,
            });

            // Assert
            expectSuccessResult(result);
            expect(createConcessionPublicationMock).toHaveBeenCalledWith({
                concession,
                regime,
            });
        });
    });

    describe("failure", () => {
        it("rejects a malformed concession id before loading the concession", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await createConcessionPublicationAction({
                concessionId: malformedId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionPublicationMock).not.toHaveBeenCalled();
        });

        it("rejects a regime outside the two the register knows before loading the concession", async () => {
            // Arrange
            const unknownRegime = "MIXED";

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
                regime: unknownRegime as ConcessionNoticeRegime,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionPublicationMock).not.toHaveBeenCalled();
        });

        it("reports not found when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionPublicationMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the concession", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "publication.exists",
            });
            createConcessionPublicationMock.mockResolvedValue(rejected);

            // Act
            const result = await createConcessionPublicationAction({
                concessionId,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
