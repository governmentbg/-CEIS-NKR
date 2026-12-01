import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "../../../../tests/default-assertions";
import { str } from "../../../application/localization/keywords";
import { failureKind } from "../../../domain/result";
import { storePublishedNoticeDocument } from "../../application/export/store-published-notice-document";
import type { PublicationFormAnswers } from "../../domain";
import { PublicationFormStatus } from "../../domain/publication-form-status";

const {
    createGeneratedDocumentMock,
    deleteByIdMock,
    findArtifactMock,
    findByIdMock,
    findFormMock,
    renderPdfMock,
    serializeOutputMock,
    updateIfUnchangedMock,
} = vi.hoisted(() => ({
    createGeneratedDocumentMock: vi.fn(),
    deleteByIdMock: vi.fn(),
    findArtifactMock: vi.fn(),
    findByIdMock: vi.fn(),
    findFormMock: vi.fn(),
    renderPdfMock: vi.fn(),
    serializeOutputMock: vi.fn(),
    updateIfUnchangedMock: vi.fn(),
}));

vi.mock("../../infrastructure/publication-form-read-only-repository", () => ({
    publicationFormReadOnlyRepository: { findById: findByIdMock },
}));

vi.mock("../../infrastructure/publication-form-repository", () => ({
    publicationFormRepository: {
        findById: findFormMock,
        updateIfUnchanged: updateIfUnchangedMock,
    },
}));

vi.mock(
    "../../infrastructure/publication-form-submission-read-only-repository",
    () => ({
        publicationFormSubmissionReadOnlyRepository: {
            findPublishedNoticeArtifact: findArtifactMock,
        },
    }),
);

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: () => ({
        renderPdf: renderPdfMock,
        serializeOutput: serializeOutputMock,
    }),
}));

vi.mock("../../../infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock("../../../application/localization", () => ({
    getTranslator: () => Promise.resolve((keyword: string) => keyword),
}));

vi.mock("../../../document", () => ({
    documentService: {
        createGeneratedDocument: createGeneratedDocumentMock,
        deleteById: deleteByIdMock,
    },
}));

const publicationFormId = "6f0f4c1e-0f5e-4f1a-9e2f-8b1d3c5a7e90";
const documentId = "0d5b6d4d-9f1e-4f0a-9b3c-2a7e4f1d6c88";
const otherDocumentId = "3c8f9a12-4b5d-4e6f-8a90-1b2c3d4e5f60";
const titleKeyword = str.procedures.publication.formNames.tedCn19;
const publishedNoticeXml = "<ContractNotice>as published</ContractNotice>";

const submittedAnswers: PublicationFormAnswers = {
    formKey: "ted:cn19",
    providerVersion: "1.14.0",
    repeatableInstances: {},
    values: { "BT-21-Procedure#0": "Concession as submitted" },
};

function mockView(
    status: PublicationFormStatus,
    exportedDocumentId: string | null = null,
    isMigrated = false,
): void {
    findByIdMock.mockResolvedValue({
        id: publicationFormId,
        formKey: submittedAnswers.formKey,
        kind: "eforms_ted",
        providerVersion: submittedAnswers.providerVersion,
        status,
        answers: submittedAnswers,
        exportedDocumentId,
        isMigrated,
    });
}

function mockFormEntity(exportedDocumentId: string | null = null): {
    attachExportedDocument: ReturnType<typeof vi.fn>;
} {
    const entity = {
        exportedDocumentId,
        attachExportedDocument: vi.fn(() => ({ isSuccess: true })),
    };
    findFormMock.mockResolvedValue(entity);

    return entity;
}

describe("storePublishedNoticeDocument", () => {
    beforeEach(() => {
        findByIdMock.mockReset();
        findFormMock.mockReset();
        findArtifactMock.mockReset();
        updateIfUnchangedMock.mockReset();
        createGeneratedDocumentMock.mockReset();
        deleteByIdMock.mockReset();
        renderPdfMock.mockReset();
        serializeOutputMock.mockReset();

        renderPdfMock.mockResolvedValue(Buffer.from("%PDF-1.7", "utf8"));
        createGeneratedDocumentMock.mockResolvedValue({
            isSuccess: true,
            value: { documentId },
        });
        updateIfUnchangedMock.mockResolvedValue({});
        findArtifactMock.mockResolvedValue({
            providerVersion: submittedAnswers.providerVersion,
            serializedOutput: publishedNoticeXml,
            submittedAnswers,
        });
    });

    describe("success", () => {
        it("renders the notice exactly as it was submitted, not a fresh serialization", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            mockFormEntity();

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(renderPdfMock).toHaveBeenCalledWith(publishedNoticeXml);
            expect(serializeOutputMock).not.toHaveBeenCalled();
        });

        it("attaches the generated document to the form and scopes it to the form", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            const entity = mockFormEntity();

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documentId).toBe(documentId);
            expect(entity.attachExportedDocument).toHaveBeenCalledWith(
                documentId,
            );
            expect(createGeneratedDocumentMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    contentType: "application/pdf",
                    scopeId: publicationFormId,
                }),
            );
        });

        it("returns the existing document without rendering a second one", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published, otherDocumentId);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documentId).toBe(otherDocumentId);
            expect(renderPdfMock).not.toHaveBeenCalled();
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("discards its own document when another writer attached one first", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            mockFormEntity(otherDocumentId);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documentId).toBe(otherDocumentId);
            expect(deleteByIdMock).toHaveBeenCalledWith(documentId);
        });

        it("discards its own document when it loses the write race", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            mockFormEntity();
            updateIfUnchangedMock.mockResolvedValue(null);
            findByIdMock
                .mockResolvedValueOnce({
                    id: publicationFormId,
                    formKey: submittedAnswers.formKey,
                    kind: "eforms_ted",
                    providerVersion: submittedAnswers.providerVersion,
                    status: PublicationFormStatus.Published,
                    answers: submittedAnswers,
                    exportedDocumentId: null,
                })
                .mockResolvedValueOnce({
                    id: publicationFormId,
                    formKey: submittedAnswers.formKey,
                    kind: "eforms_ted",
                    providerVersion: submittedAnswers.providerVersion,
                    status: PublicationFormStatus.Published,
                    answers: submittedAnswers,
                    exportedDocumentId: otherDocumentId,
                });

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documentId).toBe(otherDocumentId);
            expect(deleteByIdMock).toHaveBeenCalledWith(documentId);
        });

        it("keeps the attached document when deleting its own discarded upload fails", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            mockFormEntity(otherDocumentId);
            deleteByIdMock.mockRejectedValue(
                new Error("Blob storage is unreachable."),
            );

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documentId).toBe(otherDocumentId);
            expect(deleteByIdMock).toHaveBeenCalledWith(documentId);
        });
    });

    describe("failure", () => {
        it("refuses a form that is not published", async () => {
            // Arrange
            mockView(PublicationFormStatus.Submitted);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.invalidStatusTransition,
            );
            expect(renderPdfMock).not.toHaveBeenCalled();
        });

        it("refuses a published form with no published attempt to render", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            findArtifactMock.mockResolvedValue(null);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.publishedNoticeUnavailable,
            );
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("refuses to render a migrated published form that has no document", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published, null, true);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.state);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.publishedNoticeUnavailable,
            );
            expect(findArtifactMock).not.toHaveBeenCalled();
            expect(renderPdfMock).not.toHaveBeenCalled();
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("reports a superseded document when the form changed while it rendered", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            mockFormEntity();
            updateIfUnchangedMock.mockResolvedValue(null);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.publishedNoticeDocumentSuperseded,
            );
            expect(deleteByIdMock).toHaveBeenCalledWith(documentId);
        });

        it("lets a rendering outage through so the caller can retry", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            renderPdfMock.mockRejectedValue(new Error("TED is unreachable."));

            // Act
            const storing = storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            await expect(storing).rejects.toThrow("TED is unreachable.");
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("reports a not-found failure for a form that does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.notFound);
            expect(result.error.resource).toBe(publicationFormId);
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the upload failure without attaching a document", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            const uploadFailure = {
                isSuccess: false,
                error: { kind: "state", messageKeyword: "upload.refused" },
            };
            createGeneratedDocumentMock.mockResolvedValue(uploadFailure);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expect(result).toEqual(uploadFailure);
            expect(findFormMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("reports a not-found failure and discards its document when the form disappears while rendering", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            findFormMock.mockResolvedValue(null);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.notFound);
            expect(deleteByIdMock).toHaveBeenCalledWith(documentId);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("discards its document and returns the refusal when the form rejects the attachment", async () => {
            // Arrange
            mockView(PublicationFormStatus.Published);
            const entity = mockFormEntity();
            const attachRefusal = {
                isSuccess: false,
                error: { kind: "state", messageKeyword: "attach.refused" },
            };
            entity.attachExportedDocument.mockReturnValue(attachRefusal);

            // Act
            const result = await storePublishedNoticeDocument({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expect(result).toEqual(attachRefusal);
            expect(deleteByIdMock).toHaveBeenCalledWith(documentId);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });
    });
});
