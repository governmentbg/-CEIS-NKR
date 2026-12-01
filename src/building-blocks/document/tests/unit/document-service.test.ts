import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/document-repository", () => ({
    documentRepository: {
        create: vi.fn(),
        delete: vi.fn(),
        findById: vi.fn(),
        updateName: vi.fn(),
    },
}));

vi.mock("../../../infrastructure/blob-storage", () => ({
    blobBuckets: { private: "private", public: "public" },
    getBlobClient: vi.fn(),
}));

vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

vi.mock("../../../infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: vi.fn() },
}));

import { expectFailureResult } from "@/tests/default-assertions";
import { str } from "../../../application/localization/keywords";
import { failure, failureKind } from "../../../domain/result";
import { getBlobClient } from "../../../infrastructure/blob-storage";
import { executeInTransaction } from "../../../infrastructure/database";
import { queuedDomainEventDispatcher } from "../../../infrastructure/domain-events";
import { documentService } from "../../application/document-service";
import { documentRepository } from "../../infrastructure/document-repository";

const findByIdMock = vi.mocked(documentRepository.findById);
const createMock = vi.mocked(documentRepository.create);
const deleteMock = vi.mocked(documentRepository.delete);
const updateNameMock = vi.mocked(documentRepository.updateName);
const getBlobClientMock = vi.mocked(getBlobClient);
const executeInTransactionMock = vi.mocked(executeInTransaction);
const dispatchManyMock = vi.mocked(queuedDomainEventDispatcher.dispatchMany);

const missingDocumentId = "019a0000-0000-7000-8000-000000000001";
const ownerId = "019a0000-0000-7000-8000-000000000002";
const contractBody = Buffer.from("contract");
const contractHash = createHash("sha256").update(contractBody).digest("base64");

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("BLOB_UPLOAD_VALIDATION_SECRET", "unit-test-upload-secret");
    findByIdMock.mockResolvedValue(null);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("documentService.createUploadedDocument", () => {
    describe("failure", () => {
        it("rejects a document whose name has no extension before checking the upload validation", async () => {
            // Arrange
            const name = "contract";

            // Act
            const result = await documentService.createUploadedDocument({
                name,
                cloudName: "019a0000-0000-7000-8000-000000000003",
                bucket: "private",
                contentType: "application/pdf",
                size: contractBody.byteLength,
                sha256Hash: contractHash,
                ownerId,
                uploadValidation: "unchecked",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createMock).not.toHaveBeenCalled();
        });

        it("rejects an upload validation that was not issued for a document without an id", async () => {
            // Arrange
            const uploadValidation = "forged-upload-validation";

            // Act
            const result = await documentService.createUploadedDocument({
                name: "contract.pdf",
                cloudName: "019a0000-0000-7000-8000-000000000003",
                bucket: "private",
                contentType: "application/pdf",
                size: contractBody.byteLength,
                sha256Hash: contractHash,
                ownerId,
                uploadValidation,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.core.documents.invalid,
            );
            expect(createMock).not.toHaveBeenCalled();
        });
    });
});

describe("documentService.createGeneratedDocument", () => {
    describe("failure", () => {
        it("rejects a generated document whose name has no extension without persisting it", async () => {
            // Arrange
            const putObject = vi.fn().mockResolvedValue({
                bucketName: "private",
                size: contractBody.byteLength,
            });
            getBlobClientMock.mockReturnValue({
                putObject,
            } as unknown as ReturnType<typeof getBlobClient>);

            // Act
            const result = await documentService.createGeneratedDocument({
                body: contractBody,
                name: "contract",
                contentType: "application/pdf",
                scopeId: null,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(executeInTransactionMock).not.toHaveBeenCalled();
            expect(createMock).not.toHaveBeenCalled();
        });
    });
});

describe("documentService.validateForAttach", () => {
    describe("failure", () => {
        it("rejects a document that does not exist", async () => {
            // Arrange
            const documentId = missingDocumentId;

            // Act
            const result = await documentService.validateForAttach({
                documentId,
                scopeId: null,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.resource).toBe("document");
            expect(findByIdMock).toHaveBeenCalledWith(documentId);
        });
    });
});

describe("documentService.deleteById", () => {
    describe("success", () => {
        it("does nothing for a document that does not exist", async () => {
            // Arrange
            const documentId = missingDocumentId;

            // Act
            await documentService.deleteById(documentId);

            // Assert
            expect(findByIdMock).toHaveBeenCalledWith(documentId);
            expect(executeInTransactionMock).not.toHaveBeenCalled();
            expect(deleteMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
        });
    });
});

describe("documentService.rename", () => {
    describe("failure", () => {
        it("rejects renaming a document that does not exist", async () => {
            // Arrange
            const documentId = missingDocumentId;

            // Act
            const result = await documentService.rename(documentId, "annex");

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.resource).toBe("document");
            expect(updateNameMock).not.toHaveBeenCalled();
        });

        it("rejects a blank name without persisting the rename", async () => {
            // Arrange
            const documentId = missingDocumentId;
            const document = {
                id: documentId,
                name: "contract.pdf",
                rename: vi.fn().mockReturnValue(
                    failure({
                        kind: failureKind.validation,
                        messageKeyword: str.core.documents.invalid,
                    }),
                ),
            };
            findByIdMock.mockResolvedValue(document as never);
            const blankName = "   ";

            // Act
            const result = await documentService.rename(documentId, blankName);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(document.rename).toHaveBeenCalledWith(blankName);
            expect(updateNameMock).not.toHaveBeenCalled();
        });
    });
});
