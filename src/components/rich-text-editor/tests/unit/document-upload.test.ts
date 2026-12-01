import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    calculateFileSha256Hash,
    createDocumentAction,
    createPresignedUploadUrlAction,
    DocumentFileMaxSizeBytes,
    DocumentImageMaxSizeBytes,
} from "@/building-blocks/document-client";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    type DocumentUploadKeywords,
    uploadDocument,
} from "../../document-upload";

vi.mock("sonner", () => ({
    toast: {
        error: vi.fn(),
        loading: vi.fn(),
        success: vi.fn(),
    },
}));

vi.mock("@/building-blocks/application/forms", () => ({
    formValidationService: {
        translateErrorMessageKeyword: vi.fn(),
    },
}));

vi.mock("@/building-blocks/document-client", async (importOriginal) => ({
    ...(await importOriginal()),
    calculateFileSha256Hash: vi.fn(),
    createDocumentAction: vi.fn(),
    createPresignedUploadUrlAction: vi.fn(),
}));

const fetchMock = vi.fn();

const keywords: DocumentUploadKeywords = {
    invalidFile: "rte.upload.invalidFile" as never,
    uploadFailed: "rte.upload.failed" as never,
    uploaded: "rte.upload.uploaded" as never,
    uploading: "rte.upload.uploading" as never,
};
const toastId = "toast-1";
const scopeId = "11111111-1111-7111-8111-111111111111";
const documentId = "22222222-2222-7222-8222-222222222222";
const sha256Hash = "a".repeat(64);
const uploadUrl = "https://storage.example.test/upload?signature=abc";
const uploadValidation = { token: "validation-token" };
const translate = (key: string) => `translated:${key}`;

function createFile(name: string, type: string, size?: number): File {
    const file = new File(["content"], name, { type });

    if (size !== undefined) {
        Object.defineProperty(file, "size", { value: size });
    }

    return file;
}

function presignedUploadResult(isPrivate: boolean, file: File) {
    return success({
        document: {
            contentType: file.type,
            name: file.name,
            size: file.size,
            isPrivate,
        },
        uploadUrl,
        uploadValidation,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.mocked(toast.loading).mockReturnValue(toastId as never);
    vi.mocked(calculateFileSha256Hash).mockResolvedValue(sha256Hash);
    vi.mocked(
        formValidationService.translateErrorMessageKeyword,
    ).mockImplementation((messageKeyword: string) => translate(messageKeyword));
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    vi.mocked(createDocumentAction).mockResolvedValue(
        success({ documentId }) as never,
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("uploadDocument", () => {
    describe("success", () => {
        it("uploads a private image by default and returns the stored document", async () => {
            // Arrange
            const file = createFile("badge.png", "image/png");
            vi.mocked(createPresignedUploadUrlAction).mockResolvedValue(
                presignedUploadResult(true, file) as never,
            );

            // Act
            const result = await uploadDocument({
                file,
                kind: "image",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(createPresignedUploadUrlAction).toHaveBeenCalledWith({
                contentType: "image/png",
                isPrivate: true,
                name: "badge.png",
                scopeId,
                sha256Hash,
                size: file.size,
            });
            expect(fetchMock).toHaveBeenCalledWith(uploadUrl, {
                body: file,
                method: "PUT",
            });
            expect(createDocumentAction).toHaveBeenCalledWith({
                contentType: "image/png",
                isPrivate: true,
                name: "badge.png",
                size: file.size,
                uploadValidation,
            });
            expect(toast.loading).toHaveBeenCalledWith(
                translate(keywords.uploading),
            );
            expect(toast.success).toHaveBeenCalledWith(
                translate(keywords.uploaded),
                {
                    id: toastId,
                },
            );
            expect(result).toEqual({
                contentType: "image/png",
                documentId,
                name: "badge.png",
                size: file.size,
            });
        });

        it("uploads a file as public when the caller asks for it", async () => {
            // Arrange
            const file = createFile("regulation.pdf", "application/pdf");
            vi.mocked(createPresignedUploadUrlAction).mockResolvedValue(
                presignedUploadResult(false, file) as never,
            );

            // Act
            const result = await uploadDocument({
                file,
                isPrivate: false,
                kind: "file",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(createPresignedUploadUrlAction).toHaveBeenCalledWith(
                expect.objectContaining({ isPrivate: false }),
            );
            expect(result?.documentId).toBe(documentId);
        });

        it("rejects a file type that is not allowed for an image", async () => {
            // Arrange
            const file = createFile("regulation.pdf", "application/pdf");

            // Act
            const result = await uploadDocument({
                file,
                kind: "image",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(result).toBeNull();
            expect(toast.error).toHaveBeenCalledWith(
                translate(keywords.invalidFile),
            );
            expect(createPresignedUploadUrlAction).not.toHaveBeenCalled();
        });

        it("rejects a file larger than the maximum for documents", async () => {
            // Arrange
            const file = createFile(
                "regulation.pdf",
                "application/pdf",
                DocumentFileMaxSizeBytes + 1,
            );

            // Act
            const result = await uploadDocument({
                file,
                kind: "file",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(result).toBeNull();
            expect(toast.error).toHaveBeenCalledWith(
                translate(keywords.invalidFile),
            );
            expect(createPresignedUploadUrlAction).not.toHaveBeenCalled();
        });

        it("rejects an image larger than the maximum for images", async () => {
            // Arrange
            const file = createFile(
                "badge.png",
                "image/png",
                DocumentImageMaxSizeBytes + 1,
            );

            // Act
            const result = await uploadDocument({
                file,
                kind: "image",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(result).toBeNull();
            expect(toast.error).toHaveBeenCalledWith(
                translate(keywords.invalidFile),
            );
        });

        it("reports the reason the server refused the upload", async () => {
            // Arrange
            const file = createFile("badge.png", "image/png");
            const refusal = failure({
                kind: failureKind.validation,
                messageKeyword: "rte.upload.quotaExceeded",
            });
            vi.mocked(createPresignedUploadUrlAction).mockResolvedValue(
                refusal as never,
            );

            // Act
            const result = await uploadDocument({
                file,
                kind: "image",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(result).toBeNull();
            expect(toast.error).toHaveBeenCalledWith(
                translate("rte.upload.quotaExceeded"),
                { id: toastId },
            );
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("reports an upload the storage service did not accept", async () => {
            // Arrange
            const file = createFile("badge.png", "image/png");
            vi.mocked(createPresignedUploadUrlAction).mockResolvedValue(
                presignedUploadResult(true, file) as never,
            );
            fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

            // Act
            const result = await uploadDocument({
                file,
                kind: "image",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(result).toBeNull();
            expect(toast.error).toHaveBeenCalledWith(
                translate(keywords.uploadFailed),
                {
                    id: toastId,
                },
            );
            expect(createDocumentAction).not.toHaveBeenCalled();
        });

        it("reports a document the server refused to record", async () => {
            // Arrange
            const file = createFile("badge.png", "image/png");
            vi.mocked(createPresignedUploadUrlAction).mockResolvedValue(
                presignedUploadResult(true, file) as never,
            );
            vi.mocked(createDocumentAction).mockResolvedValue(
                failure({
                    kind: failureKind.validation,
                    messageKeyword: "rte.upload.invalidDocument",
                }) as never,
            );

            // Act
            const result = await uploadDocument({
                file,
                kind: "image",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(result).toBeNull();
            expect(toast.error).toHaveBeenCalledWith(
                translate("rte.upload.invalidDocument"),
                { id: toastId },
            );
            expect(toast.success).not.toHaveBeenCalled();
        });

        it("reports an unexpected network failure during the upload", async () => {
            // Arrange
            const file = createFile("badge.png", "image/png");
            vi.mocked(createPresignedUploadUrlAction).mockResolvedValue(
                presignedUploadResult(true, file) as never,
            );
            fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

            // Act
            const result = await uploadDocument({
                file,
                kind: "image",
                keywords,
                scopeId,
                t: translate,
            });

            // Assert
            expect(result).toBeNull();
            expect(toast.error).toHaveBeenCalledWith(
                translate(keywords.uploadFailed),
                {
                    id: toastId,
                },
            );
        });
    });
});
