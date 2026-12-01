import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { createPresignedDownloadUrlMock } = vi.hoisted(() => ({
    createPresignedDownloadUrlMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        createPresignedDownloadUrl: createPresignedDownloadUrlMock,
    },
}));

import { getSignedConcessionaireSelectionDecisionDownloadUrlUseCase } from "../../application/get-signed-concessionaire-selection-decision-download-url/get-signed-concessionaire-selection-decision-download-url";

const signedDocumentId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    createPresignedDownloadUrlMock.mockResolvedValue(
        success({ url: "https://storage.example.test/signed.pdf" }),
    );
});

describe("getSignedConcessionaireSelectionDecisionDownloadUrlUseCase", () => {
    describe("success", () => {
        it("returns a presigned URL for the signed document of the decision", async () => {
            // Arrange
            const decision = { signedDocumentId };

            // Act
            const result =
                await getSignedConcessionaireSelectionDecisionDownloadUrlUseCase(
                    decision as never,
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                url: "https://storage.example.test/signed.pdf",
            });
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                signedDocumentId,
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the decision has no signed document yet", async () => {
            // Arrange
            const decision = { signedDocumentId: null };

            // Act
            const result =
                await getSignedConcessionaireSelectionDecisionDownloadUrlUseCase(
                    decision as never,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });
    });
});
