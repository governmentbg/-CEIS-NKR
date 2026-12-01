import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "../../../../tests/default-assertions";
import { str } from "../../../application/localization/keywords";
import { failureKind } from "../../../domain/result";
import { exportPublicationFormPdf } from "../../application/export/export-publication-form-pdf";
import type {
    PublicationFormAnswers,
    PublicationFormBindingResolver,
} from "../../domain";
import { PublicationFormStatus } from "../../domain/publication-form-status";

const {
    createPresignedDownloadUrlMock,
    findByIdMock,
    renderPdfMock,
    serializeOutputMock,
    storePublishedNoticeDocumentMock,
} = vi.hoisted(() => ({
    createPresignedDownloadUrlMock: vi.fn(),
    findByIdMock: vi.fn(),
    renderPdfMock: vi.fn(),
    serializeOutputMock: vi.fn(),
    storePublishedNoticeDocumentMock: vi.fn(),
}));

vi.mock("../../infrastructure/publication-form-read-only-repository", () => ({
    publicationFormReadOnlyRepository: { findById: findByIdMock },
}));

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: () => ({
        renderPdf: renderPdfMock,
        serializeOutput: serializeOutputMock,
        listBindings: () => [
            {
                nodeKey: "BT-21-Procedure#0",
                sourceId: "procedure.concessionName",
            },
        ],
    }),
}));

vi.mock("../../application/export/store-published-notice-document", () => ({
    storePublishedNoticeDocument: storePublishedNoticeDocumentMock,
}));

vi.mock("../../../application/localization", () => ({
    getTranslator: () => Promise.resolve((keyword: string) => keyword),
}));

vi.mock("../../../document", () => ({
    documentService: {
        createPresignedDownloadUrl: createPresignedDownloadUrlMock,
    },
}));

const publicationFormId = "6f0f4c1e-0f5e-4f1a-9e2f-8b1d3c5a7e90";
const storedDocumentId = "0d5b6d4d-9f1e-4f0a-9b3c-2a7e4f1d6c88";
const downloadUrl = "https://blob.example/notice.pdf";
const boundNodeKey = "BT-21-Procedure#0";
const lastSyncedConcessionName = "Concession as last synced";
const currentConcessionName = "Concession as the procedure now names it";
const titleKeyword = str.procedures.publication.formNames.tedCn19;

const storedAnswers: PublicationFormAnswers = {
    formKey: "ted:cn19",
    providerVersion: "1.14.0",
    repeatableInstances: {},
    values: { [boundNodeKey]: lastSyncedConcessionName },
};

const resolver: PublicationFormBindingResolver = {
    resolve: () =>
        Promise.resolve({ "procedure.concessionName": currentConcessionName }),
};

function mockForm(
    status: PublicationFormStatus,
    exportedDocumentId: string | null = null,
    isMigrated = false,
): void {
    findByIdMock.mockResolvedValue({
        id: publicationFormId,
        formKey: storedAnswers.formKey,
        kind: "eforms_ted",
        providerVersion: storedAnswers.providerVersion,
        status,
        answers: storedAnswers,
        exportedDocumentId,
        isMigrated,
    });
}

function serializedAnswers(): PublicationFormAnswers {
    return serializeOutputMock.mock.calls[0][0];
}

describe("exportPublicationFormPdf", () => {
    beforeEach(() => {
        findByIdMock.mockReset();
        renderPdfMock.mockReset();
        serializeOutputMock.mockReset();
        storePublishedNoticeDocumentMock.mockReset();
        createPresignedDownloadUrlMock.mockReset();
        renderPdfMock.mockResolvedValue(Buffer.from("%PDF-1.7", "utf8"));
        serializeOutputMock.mockResolvedValue({
            contentType: "application/xml",
            content: "<ContractNotice />",
        });
        createPresignedDownloadUrlMock.mockResolvedValue({
            isSuccess: true,
            value: { url: downloadUrl },
        });
    });

    describe("success", () => {
        it("previews an editable form with the bound value resolved from the owning record", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Draft);

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
                resolver,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.kind).toBe("preview");
            expect(serializedAnswers().values[boundNodeKey]).toBe(
                currentConcessionName,
            );
        });

        it("renders a preview through the provider from a freshly serialized notice", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Draft);

            // Act
            await exportPublicationFormPdf({ publicationFormId, titleKeyword });

            // Assert
            expect(renderPdfMock).toHaveBeenCalledWith("<ContractNotice />");
        });

        it("falls back to the stored answers when no resolver is supplied", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Draft);

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(serializedAnswers().values[boundNodeKey]).toBe(
                lastSyncedConcessionName,
            );
        });

        it("serves the stored document of a published form without rendering", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published, storedDocumentId);

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
                resolver,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toMatchObject({
                kind: "stored",
                downloadUrl,
            });
            expect(renderPdfMock).not.toHaveBeenCalled();
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                storedDocumentId,
            );
        });

        it("serves the stored PDF of a migrated form without rendering", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published, storedDocumentId, true);

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toMatchObject({ kind: "stored", downloadUrl });
            expect(renderPdfMock).not.toHaveBeenCalled();
        });

        it("produces and keeps the document of a published form that has none", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published);
            storePublishedNoticeDocumentMock.mockResolvedValue({
                isSuccess: true,
                value: { documentId: storedDocumentId, fileName: "notice.pdf" },
            });

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.kind).toBe("stored");
            expect(storePublishedNoticeDocumentMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword,
            });
        });
    });

    describe("failure", () => {
        it("reports a service failure when the provider cannot render a preview", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Draft);
            renderPdfMock.mockRejectedValue(new Error("TED is unreachable."));

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.exportServiceError,
            );
        });

        it("reports the store failure when a published notice cannot be documented", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published);
            storePublishedNoticeDocumentMock.mockResolvedValue({
                isSuccess: false,
                error: {
                    kind: "state",
                    messageKeyword:
                        str.publicationForms.errors.publishedNoticeUnavailable,
                },
            });

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.publishedNoticeUnavailable,
            );
        });

        it("reports a not-found failure for a form that does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.notFound);
            expect(result.error.resource).toBe(publicationFormId);
            expect(renderPdfMock).not.toHaveBeenCalled();
        });

        it("reports a service failure when a published notice throws while being documented", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published);
            storePublishedNoticeDocumentMock.mockRejectedValue(
                new Error("Blob storage is unreachable."),
            );

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.exportServiceError,
            );
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });

        it("returns the failure of the download link for a stored published notice", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published, storedDocumentId);
            const urlFailure = {
                isSuccess: false,
                error: {
                    kind: "state",
                    messageKeyword:
                        str.publicationForms.errors.publishedNoticeUnavailable,
                },
            };
            createPresignedDownloadUrlMock.mockResolvedValue(urlFailure);

            // Act
            const result = await exportPublicationFormPdf({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expect(result).toEqual(urlFailure);
            expect(storePublishedNoticeDocumentMock).not.toHaveBeenCalled();
        });
    });
});
