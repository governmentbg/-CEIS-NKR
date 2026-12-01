import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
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
    deleteConcessionAmendmentNoticeMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageConcessionMock: vi.fn(),
    getConcessionMock: vi.fn(),
    deleteConcessionAmendmentNoticeMock: vi.fn(),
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
    "../../application/delete-concession-amendment-notice/delete-concession-amendment-notice",
    () => ({
        deleteConcessionAmendmentNotice: deleteConcessionAmendmentNoticeMock,
    }),
);

const { deleteConcessionAmendmentNoticeAction } = await import(
    "../../application/delete-concession-amendment-notice/delete-concession-amendment-notice.action"
);

const concessionId = createUuid();
const concedentOrganizationId = createUuid();
const concession = { id: concessionId, concedentOrganizationId };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("deleteConcessionAmendmentNoticeAction", () => {
    describe("success", () => {
        it("deletes the amendment notice of the concession and revalidates the concession layout", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            const deleted = success();
            deleteConcessionAmendmentNoticeMock.mockResolvedValue(deleted);

            // Act
            const result = await deleteConcessionAmendmentNoticeAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(getConcessionMock).toHaveBeenCalledWith(concessionId);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(deleteConcessionAmendmentNoticeMock).toHaveBeenCalledWith(
                concession,
            );
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/concessions/${concessionId}`,
                "layout",
            );
            expect(result).toBe(deleted);
        });
    });

    describe("failure", () => {
        it("rejects a malformed concession id before loading the concession", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await deleteConcessionAmendmentNoticeAction({
                concessionId: malformedId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(deleteConcessionAmendmentNoticeMock).not.toHaveBeenCalled();
        });

        it("reports not found when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await deleteConcessionAmendmentNoticeAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(deleteConcessionAmendmentNoticeMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the concession", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(concession);
            canManageConcessionMock.mockResolvedValue(undefined);
            const rejected = failure({
                kind: failureKind.state,
                messageKeyword: "amendment.notSubmitted",
            });
            deleteConcessionAmendmentNoticeMock.mockResolvedValue(rejected);

            // Act
            const result = await deleteConcessionAmendmentNoticeAction({
                concessionId,
            });

            // Assert
            expect(result).toBe(rejected);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
