import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization-client";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { usePublicationFormExport } from "../../use-publication-form-export";

const { toastErrorMock, downloadFileFromUrlMock, downloadPdfPreviewMock } =
    vi.hoisted(() => ({
        toastErrorMock: vi.fn(),
        downloadFileFromUrlMock: vi.fn(),
        downloadPdfPreviewMock: vi.fn(),
    }));

vi.mock("sonner", () => ({ toast: { error: toastErrorMock } }));

vi.mock(
    "@/building-blocks/application/localization-client",
    async (original) => ({
        ...(await original<
            typeof import("@/building-blocks/application/localization-client")
        >()),
        useTranslator: () => (keyword: string) => keyword,
    }),
);

vi.mock("@/building-blocks/document-client", () => ({
    downloadFileFromUrl: downloadFileFromUrlMock,
}));

vi.mock("@/components/pdf/download-pdf-preview", () => ({
    downloadPdfPreview: downloadPdfPreviewMock,
}));

const exportFailedKeyword = str.publicationForms.export.failed;

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("usePublicationFormExport", () => {
    describe("success", () => {
        it("downloads a stored export from its download URL without reporting an error", async () => {
            // Arrange
            const exportAction = vi.fn().mockResolvedValue(
                success({
                    kind: "stored",
                    downloadUrl: "https://files.example/notice.pdf",
                }),
            );
            downloadFileFromUrlMock.mockResolvedValue(true);
            const { result } = renderHook(() =>
                usePublicationFormExport({ exportAction }),
            );

            // Act
            await act(async () => {
                result.current.exportPdf();
            });

            // Assert
            await waitFor(() =>
                expect(downloadFileFromUrlMock).toHaveBeenCalledWith(
                    "https://files.example/notice.pdf",
                ),
            );
            expect(toastErrorMock).not.toHaveBeenCalled();
            expect(downloadPdfPreviewMock).not.toHaveBeenCalled();
        });

        it("previews an inline export as a downloaded PDF from its base64 content", async () => {
            // Arrange
            const exportAction = vi.fn().mockResolvedValue(
                success({
                    kind: "inline",
                    fileName: "notice.pdf",
                    contentBase64: "JVBERi0=",
                }),
            );
            const { result } = renderHook(() =>
                usePublicationFormExport({ exportAction }),
            );

            // Act
            await act(async () => {
                result.current.exportPdf();
            });

            // Assert
            await waitFor(() =>
                expect(downloadPdfPreviewMock).toHaveBeenCalledWith(
                    "notice.pdf",
                    "JVBERi0=",
                ),
            );
            expect(downloadFileFromUrlMock).not.toHaveBeenCalled();
        });

        it("skips the export when the pre-export check is declined", async () => {
            // Arrange
            const exportAction = vi.fn().mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "publicationForm.blocked",
                }),
            );
            const beforeExport = vi.fn().mockResolvedValue(false);
            const { result } = renderHook(() =>
                usePublicationFormExport({ exportAction, beforeExport }),
            );

            // Act
            await act(async () => {
                result.current.exportPdf();
            });

            // Assert
            await waitFor(() => expect(beforeExport).toHaveBeenCalledTimes(1));
            expect(exportAction).not.toHaveBeenCalled();
            expect(toastErrorMock).not.toHaveBeenCalled();
        });

        it("reports the export failure with a toast", async () => {
            // Arrange
            const exportAction = vi.fn().mockResolvedValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword: "publicationForm.blocked",
                }),
            );
            const { result } = renderHook(() =>
                usePublicationFormExport({ exportAction }),
            );

            // Act
            await act(async () => {
                result.current.exportPdf();
            });

            // Assert
            await waitFor(() =>
                expect(toastErrorMock).toHaveBeenCalledWith(
                    exportFailedKeyword,
                ),
            );
            expect(downloadPdfPreviewMock).not.toHaveBeenCalled();
        });

        it("reports a stored export whose download cannot start with a toast", async () => {
            // Arrange
            const exportAction = vi.fn().mockResolvedValue(
                success({
                    kind: "stored",
                    downloadUrl: "https://files.example/notice.pdf",
                }),
            );
            downloadFileFromUrlMock.mockResolvedValue(false);
            const { result } = renderHook(() =>
                usePublicationFormExport({ exportAction }),
            );

            // Act
            await act(async () => {
                result.current.exportPdf();
            });

            // Assert
            await waitFor(() =>
                expect(toastErrorMock).toHaveBeenCalledWith(
                    exportFailedKeyword,
                ),
            );
        });
    });
});
