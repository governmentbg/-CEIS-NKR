import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    findReferenceByIdMock,
    findDecisionByIdMock,
    createPresignedDownloadUrlMock,
} = vi.hoisted(() => ({
    findReferenceByIdMock: vi.fn(),
    findDecisionByIdMock: vi.fn(),
    createPresignedDownloadUrlMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        createPresignedDownloadUrl: createPresignedDownloadUrlMock,
    },
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-document-read-only-repository",
    () => ({
        concessionaireSelectionDecisionDocumentReadOnlyRepository: {
            findReferenceById: findReferenceByIdMock,
        },
    }),
);

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            findById: findDecisionByIdMock,
        },
    }),
);

import { getConcessionaireSelectionDecisionDocumentDownloadUrl } from "../../application/get-concessionaire-selection-decision-document-download-url/get-concessionaire-selection-decision-document-download-url";

const documentId = createUuid();
const decisionId = createUuid();
const storageDocumentId = createUuid();
const decision = { id: decisionId };

beforeEach(() => {
    vi.clearAllMocks();
    findReferenceByIdMock.mockResolvedValue({
        concessionaireSelectionDecisionId: decisionId,
        documentId: storageDocumentId,
    });
    findDecisionByIdMock.mockResolvedValue(decision);
    createPresignedDownloadUrlMock.mockResolvedValue(
        success({ url: "https://storage.example.test/d.pdf" }),
    );
});

describe("getConcessionaireSelectionDecisionDocumentDownloadUrl", () => {
    describe("success", () => {
        it("authorizes the caller against the decision and returns a presigned URL for the document", async () => {
            // Arrange
            const authorizeManagement = vi.fn().mockResolvedValue(undefined);

            // Act
            const result =
                await getConcessionaireSelectionDecisionDocumentDownloadUrl({
                    concessionaireSelectionDecisionDocumentId: documentId,
                    authorizeManagement,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                url: "https://storage.example.test/d.pdf",
            });
            expect(authorizeManagement).toHaveBeenCalledWith(decision);
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                storageDocumentId,
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found failure without authorizing when the document does not exist", async () => {
            // Arrange
            findReferenceByIdMock.mockResolvedValue(null);
            const authorizeManagement = vi.fn();

            // Act
            const result =
                await getConcessionaireSelectionDecisionDocumentDownloadUrl({
                    concessionaireSelectionDecisionDocumentId: documentId,
                    authorizeManagement,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(authorizeManagement).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the decision of the document does not exist", async () => {
            // Arrange
            findDecisionByIdMock.mockResolvedValue(null);
            const authorizeManagement = vi.fn();

            // Act
            const result =
                await getConcessionaireSelectionDecisionDocumentDownloadUrl({
                    concessionaireSelectionDecisionDocumentId: documentId,
                    authorizeManagement,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(authorizeManagement).not.toHaveBeenCalled();
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });
    });
});
