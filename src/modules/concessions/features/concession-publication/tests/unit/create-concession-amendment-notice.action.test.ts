import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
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
    createConcessionAmendmentNoticeMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageConcessionMock: vi.fn(),
    getConcessionMock: vi.fn(),
    createConcessionAmendmentNoticeMock: vi.fn(),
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
    "../../application/create-concession-amendment-notice/create-concession-amendment-notice",
    () => ({
        createConcessionAmendmentNotice: createConcessionAmendmentNoticeMock,
    }),
);

const { createConcessionAmendmentNoticeAction } = await import(
    "../../application/create-concession-amendment-notice/create-concession-amendment-notice.action"
);

const concessionId = createUuid();
const concedentOrganizationId = createUuid();
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createConcessionAmendmentNoticeAction", () => {
    describe("success", () => {
        it("creates the amendment notice with the chosen modification ground and revalidates the concession layout", async () => {
            // Arrange
            const modificationGround =
                ConcessionModificationGround.ReviewClause;
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            const created = success({ concessionPublicationId: createUuid() });
            createConcessionAmendmentNoticeMock.mockResolvedValue(created);

            // Act
            const result = await createConcessionAmendmentNoticeAction({
                concessionId,
                modificationGround,
            });

            // Assert
            expectSuccessResult(result);
            expect(getConcessionMock).toHaveBeenCalledWith(concessionId);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(createConcessionAmendmentNoticeMock).toHaveBeenCalledWith({
                concession,
                modificationGround,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${concessionId}`,
                "layout",
            );
            expect(result).toBe(created);
        });

        it("passes a null modification ground when the dialog sent none", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            createConcessionAmendmentNoticeMock.mockResolvedValue(success());

            // Act
            await createConcessionAmendmentNoticeAction({ concessionId });

            // Assert
            expect(createConcessionAmendmentNoticeMock).toHaveBeenCalledWith({
                concession,
                modificationGround: null,
            });
        });
    });

    describe("failure", () => {
        it("rejects a malformed concession id before loading the concession", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await createConcessionAmendmentNoticeAction({
                concessionId: malformedId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionAmendmentNoticeMock).not.toHaveBeenCalled();
        });

        it("reports not found when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionAmendmentNoticeAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(createConcessionAmendmentNoticeMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the concession", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "amendment.exists",
            });
            createConcessionAmendmentNoticeMock.mockResolvedValue(rejected);

            // Act
            const result = await createConcessionAmendmentNoticeAction({
                concessionId,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
