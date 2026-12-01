import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "../../../../tests/default-assertions";
import { str } from "../../../application/localization/keywords";
import { failureKind } from "../../../domain/result";
import { logger } from "../../../infrastructure/logging";
import { resolvePublicationFormSnapshot } from "../../application/export/render-publication-form-snapshot";
import type { PublicationFormAnswers } from "../../domain";
import { PublicationFormStatus } from "../../domain/publication-form-status";

const { findByIdMock, renderNoticePdfMock, storePublishedNoticeDocumentMock } =
    vi.hoisted(() => ({
        findByIdMock: vi.fn(),
        renderNoticePdfMock: vi.fn(),
        storePublishedNoticeDocumentMock: vi.fn(),
    }));

vi.mock("../../infrastructure/publication-form-read-only-repository", () => ({
    publicationFormReadOnlyRepository: { findById: findByIdMock },
}));

vi.mock("../../application/export/render-notice-pdf", () => ({
    renderNoticePdf: renderNoticePdfMock,
}));

vi.mock("../../application/export/store-published-notice-document", () => ({
    storePublishedNoticeDocument: storePublishedNoticeDocumentMock,
}));

vi.mock("../../../application/localization", () => ({
    getTranslator: () =>
        Promise.resolve((keyword: string) => `Notice ${keyword}`),
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: {
        error: vi.fn(),
    },
}));

const publicationFormId = "6f0f4c1e-0f5e-4f1a-9e2f-8b1d3c5a7e90";
const storedDocumentId = "0d5b6d4d-9f1e-4f0a-9b3c-2a7e4f1d6c88";
const storedAfterPublishDocumentId = "3c8f9a12-4b5d-4e6f-8a90-1b2c3d4e5f60";
const titleKeyword = str.procedures.publication.formNames.tedCn19;
const renderedContent = Buffer.from("%PDF-1.7", "utf8");

const answers: PublicationFormAnswers = {
    formKey: "ted:cn19",
    providerVersion: "1.14.0",
    repeatableInstances: {},
    values: {},
};

function mockForm(
    status: PublicationFormStatus,
    exportedDocumentId: string | null = null,
): void {
    findByIdMock.mockResolvedValue({
        id: publicationFormId,
        formKey: answers.formKey,
        kind: "eforms_ted",
        providerVersion: answers.providerVersion,
        status,
        answers,
        exportedDocumentId,
    });
}

describe("resolvePublicationFormSnapshot", () => {
    beforeEach(() => {
        findByIdMock.mockReset();
        renderNoticePdfMock.mockReset();
        storePublishedNoticeDocumentMock.mockReset();
        vi.mocked(logger.error).mockClear();
        renderNoticePdfMock.mockResolvedValue(renderedContent);
    });

    describe("success", () => {
        it("renders a draft form into a rendered snapshot named after its title", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Draft);

            // Act
            const result = await resolvePublicationFormSnapshot({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                kind: "rendered",
                fileName: `Notice ${titleKeyword}.pdf`,
                content: renderedContent,
            });
            expect(storePublishedNoticeDocumentMock).not.toHaveBeenCalled();
        });

        it("references the stored document of a published form without storing again", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published, storedDocumentId);

            // Act
            const result = await resolvePublicationFormSnapshot({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                kind: "stored",
                fileName: `Notice ${titleKeyword}.pdf`,
                documentId: storedDocumentId,
            });
            expect(storePublishedNoticeDocumentMock).not.toHaveBeenCalled();
        });

        it("stores and references the document of a published form that has none yet", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published);
            storePublishedNoticeDocumentMock.mockResolvedValue({
                isSuccess: true,
                value: {
                    documentId: storedAfterPublishDocumentId,
                    fileName: `Notice ${titleKeyword}.pdf`,
                },
            });

            // Act
            const result = await resolvePublicationFormSnapshot({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                kind: "stored",
                fileName: `Notice ${titleKeyword}.pdf`,
                documentId: storedAfterPublishDocumentId,
            });
            expect(storePublishedNoticeDocumentMock).toHaveBeenCalledWith({
                publicationFormId,
                titleKeyword,
            });
        });
    });

    describe("failure", () => {
        it("reports a not-found failure for a form that does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await resolvePublicationFormSnapshot({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.notFound);
            expect(result.error.resource).toBe(publicationFormId);
            expect(renderNoticePdfMock).not.toHaveBeenCalled();
        });

        it("reports a service failure and logs when a draft form fails to render", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Draft);
            const renderError = new Error("TED is unreachable.");
            renderNoticePdfMock.mockRejectedValue(renderError);

            // Act
            const result = await resolvePublicationFormSnapshot({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.exportServiceError,
            );
            expect(logger.error).toHaveBeenCalledWith(
                renderError,
                "Rendering the publication form snapshot failed.",
                { publicationFormId, formKey: answers.formKey },
            );
        });

        it("reports a service failure and logs when storing a published notice throws", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published);
            const storeError = new Error("Blob storage is unreachable.");
            storePublishedNoticeDocumentMock.mockRejectedValue(storeError);

            // Act
            const result = await resolvePublicationFormSnapshot({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.publicationForms.errors.exportServiceError,
            );
            expect(logger.error).toHaveBeenCalledWith(
                storeError,
                "Rendering the publication form snapshot failed.",
                { publicationFormId, formKey: answers.formKey },
            );
        });

        it("returns the store failure result for a published notice that cannot be documented", async () => {
            // Arrange
            mockForm(PublicationFormStatus.Published);
            const storeFailure = {
                isSuccess: false,
                error: {
                    kind: failureKind.state,
                    messageKeyword:
                        str.publicationForms.errors.publishedNoticeUnavailable,
                },
            };
            storePublishedNoticeDocumentMock.mockResolvedValue(storeFailure);

            // Act
            const result = await resolvePublicationFormSnapshot({
                publicationFormId,
                titleKeyword,
            });

            // Assert
            expect(result).toEqual(storeFailure);
        });
    });
});
