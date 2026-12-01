import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    showToastError: vi.fn(),
    downloadFileFromUrl: vi.fn(),
}));

vi.mock("sonner", () => ({
    toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));
vi.mock("@/building-blocks/application/forms", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application/forms")
    >()),
    formValidationService: { showToastError: mocks.showToastError },
}));
vi.mock(
    "@/building-blocks/application/localization-client",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/application/localization-client")
        >()),
        useTranslator: () => (keyword: string) => `t:${keyword}`,
    }),
);
vi.mock("@/building-blocks/document-client", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/document-client")
    >()),
    downloadFileFromUrl: mocks.downloadFileFromUrl,
}));

import { str } from "@/building-blocks/application/localization-client";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { useDecisionDocumentActions } from "../../use-decision-document-actions";

const archiveUrl = "https://storage.example.test/decisions.zip";
const documentUrl = "https://storage.example.test/decision.pdf";
const notFound = failure({
    kind: failureKind.notFound,
    messageKeyword: "decisionNotFound",
});

beforeEach(() => {
    vi.clearAllMocks();
});

describe("useDecisionDocumentActions", () => {
    describe("success", () => {
        it("announces a generated decision document", async () => {
            // Arrange
            const { result } = renderHook(() => useDecisionDocumentActions());
            const runAction = vi.fn().mockResolvedValue(success({ id: "1" }));

            // Act
            await act(async () => {
                result.current.generate(runAction);
            });

            // Assert
            expect(runAction).toHaveBeenCalledTimes(1);
            expect(mocks.toastSuccess).toHaveBeenCalledWith(
                `t:${str.signedDocuments.versions.generated}`,
            );
            expect(mocks.showToastError).not.toHaveBeenCalled();
        });

        it("shows the error of a generation that failed and announces nothing", async () => {
            // Arrange
            const { result } = renderHook(() => useDecisionDocumentActions());
            const runAction = vi.fn().mockResolvedValue(notFound);

            // Act
            await act(async () => {
                result.current.generate(runAction);
            });

            // Assert
            expect(mocks.showToastError).toHaveBeenCalledWith(
                notFound.error,
                expect.any(Function),
                true,
            );
            expect(mocks.toastSuccess).not.toHaveBeenCalled();
        });

        it("downloads the file behind a resolved url without reporting an error", async () => {
            // Arrange
            mocks.downloadFileFromUrl.mockResolvedValue(true);
            const { result } = renderHook(() => useDecisionDocumentActions());
            const resolveUrlAction = vi
                .fn()
                .mockResolvedValue(success({ url: documentUrl }));

            // Act
            await act(async () => {
                result.current.download(resolveUrlAction);
            });

            // Assert
            expect(mocks.downloadFileFromUrl).toHaveBeenCalledWith(documentUrl);
            expect(mocks.toastError).not.toHaveBeenCalled();
        });

        it("reports a download the browser could not complete", async () => {
            // Arrange
            mocks.downloadFileFromUrl.mockResolvedValue(false);
            const { result } = renderHook(() => useDecisionDocumentActions());
            const resolveUrlAction = vi
                .fn()
                .mockResolvedValue(success({ url: documentUrl }));

            // Act
            await act(async () => {
                result.current.download(resolveUrlAction);
            });

            // Assert
            expect(mocks.toastError).toHaveBeenCalledWith(
                `t:${str.core.documents.downloadFailed}`,
            );
        });

        it("starts the archive download for the given url", () => {
            // Arrange
            mocks.downloadFileFromUrl.mockResolvedValue(true);
            const { result } = renderHook(() => useDecisionDocumentActions());

            // Act
            result.current.downloadArchive(archiveUrl);

            // Assert
            expect(mocks.downloadFileFromUrl).toHaveBeenCalledWith(archiveUrl);
        });

        it("shows the error of a download whose url could not be resolved and downloads nothing", async () => {
            // Arrange
            const { result } = renderHook(() => useDecisionDocumentActions());
            const resolveUrlAction = vi.fn().mockResolvedValue(notFound);

            // Act
            await act(async () => {
                result.current.download(resolveUrlAction);
            });

            // Assert
            expect(mocks.showToastError).toHaveBeenCalledWith(
                notFound.error,
                expect.any(Function),
                true,
            );
            expect(mocks.downloadFileFromUrl).not.toHaveBeenCalled();
        });
    });
});
