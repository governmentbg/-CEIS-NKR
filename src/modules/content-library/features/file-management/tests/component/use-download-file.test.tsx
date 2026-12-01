import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";

const {
    getFileDownloadUrlActionMock,
    downloadFileFromUrlMock,
    toastErrorMock,
    translateErrorMessageKeywordMock,
    translateMock,
} = vi.hoisted(() => ({
    getFileDownloadUrlActionMock: vi.fn(),
    downloadFileFromUrlMock: vi.fn(),
    toastErrorMock: vi.fn(),
    translateErrorMessageKeywordMock: vi.fn(),
    translateMock: vi.fn(),
}));

vi.mock("sonner", () => ({
    toast: {
        error: toastErrorMock,
    },
}));

vi.mock("@/building-blocks/application/forms", () => ({
    formValidationService: {
        translateErrorMessageKeyword: translateErrorMessageKeywordMock,
    },
}));

vi.mock("@/building-blocks/application/localization-client", () => ({
    str: {
        core: {
            documents: {
                downloadFailed: "core.documents.downloadFailed",
            },
        },
    },
    useTranslator: () => translateMock,
}));

vi.mock("@/building-blocks/document-client", () => ({
    downloadFileFromUrl: downloadFileFromUrlMock,
}));

vi.mock(
    "../../application/get-file-download-url/get-file-download-url.action",
    () => ({
        getFileDownloadUrlAction: getFileDownloadUrlActionMock,
    }),
);

import { useDownloadFile } from "../../components/folder-content/use-download-file";

const concedentOrganizationId = createUuid();
const fileEntryId = createUuid();
const downloadUrl = "https://storage.example.test/annex.pdf?sig=abc";

beforeEach(() => {
    vi.clearAllMocks();
    translateMock.mockImplementation(
        (keyword: string) => `translated:${keyword}`,
    );
    translateErrorMessageKeywordMock.mockImplementation(
        (keyword: string) => `error:${keyword}`,
    );
});

async function triggerDownload() {
    const { result } = renderHook(() =>
        useDownloadFile({ concedentOrganizationId, fileEntryId }),
    );

    await act(async () => {
        result.current.download();
    });
    await waitFor(() => expect(result.current.isPending).toBe(false));
}

describe("useDownloadFile", () => {
    describe("success", () => {
        it("requests the download URL for the file and downloads it without reporting an error", async () => {
            // Arrange
            getFileDownloadUrlActionMock.mockResolvedValue(
                success({ url: downloadUrl }),
            );
            downloadFileFromUrlMock.mockResolvedValue(true);

            // Act
            await triggerDownload();

            // Assert
            expect(getFileDownloadUrlActionMock).toHaveBeenCalledWith({
                concedentOrganizationId,
                fileEntryId,
            });
            expect(downloadFileFromUrlMock).toHaveBeenCalledWith(downloadUrl);
            expect(toastErrorMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("shows the translated reason when the server refuses the download", async () => {
            // Arrange
            const messageKeyword = str.contentLibrary.errors.fileNotFound;
            getFileDownloadUrlActionMock.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword,
                }),
            );

            // Act
            await triggerDownload();

            // Assert
            expect(translateErrorMessageKeywordMock).toHaveBeenCalledWith(
                messageKeyword,
                translateMock,
            );
            expect(toastErrorMock).toHaveBeenCalledWith(
                `error:${messageKeyword}`,
            );
            expect(downloadFileFromUrlMock).not.toHaveBeenCalled();
        });

        it("shows the download failure message when the file cannot be fetched from its URL", async () => {
            // Arrange
            getFileDownloadUrlActionMock.mockResolvedValue(
                success({ url: downloadUrl }),
            );
            downloadFileFromUrlMock.mockResolvedValue(false);

            // Act
            await triggerDownload();

            // Assert
            expect(toastErrorMock).toHaveBeenCalledWith(
                "translated:core.documents.downloadFailed",
            );
        });
    });
});
