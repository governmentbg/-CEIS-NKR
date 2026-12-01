import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import type { Keyword } from "@/building-blocks/application/localization-client";
import {
    allowedDocumentFileContentTypes,
    allowedDocumentImageContentTypes,
    calculateFileSha256Hash,
    createDocumentAction,
    createPresignedUploadUrlAction,
    DocumentFileMaxSizeBytes,
    DocumentImageMaxSizeBytes,
    isAllowedDocumentFileContentType,
    isAllowedDocumentImageContentType,
} from "@/building-blocks/document-client";

export type UploadedDocument = {
    readonly documentId: string;
    readonly name: string;
    readonly contentType: string;
    readonly size: number;
};

export type DocumentUploadKeywords = {
    readonly uploading: Keyword;
    readonly uploaded: Keyword;
    readonly invalidFile: Keyword;
    readonly uploadFailed: Keyword;
};

export async function uploadDocument({
    file,
    kind,
    scopeId,
    isPrivate = true,
    t,
    keywords,
}: {
    readonly file: File;
    readonly kind: "image" | "file";
    readonly scopeId: string;
    readonly isPrivate?: boolean;
    readonly t: (key: Keyword) => string;
    readonly keywords: DocumentUploadKeywords;
}): Promise<UploadedDocument | null> {
    const isAllowed =
        kind === "image"
            ? isAllowedDocumentImageContentType(file.type)
            : isAllowedDocumentFileContentType(file.type);
    const maxSize =
        kind === "image" ? DocumentImageMaxSizeBytes : DocumentFileMaxSizeBytes;

    if (!isAllowed || file.size > maxSize) {
        toast.error(t(keywords.invalidFile));
        return null;
    }

    const toastId = toast.loading(t(keywords.uploading));

    try {
        const sha256Hash = await calculateFileSha256Hash(file);
        const uploadUrlResult = await createPresignedUploadUrlAction({
            contentType: file.type,
            isPrivate,
            name: file.name,
            scopeId,
            sha256Hash,
            size: file.size,
        });

        if (!uploadUrlResult.isSuccess) {
            toast.error(
                formValidationService.translateErrorMessageKeyword(
                    uploadUrlResult.error.messageKeyword,
                    t,
                ),
                { id: toastId },
            );
            return null;
        }

        const uploadResponse = await fetch(uploadUrlResult.value.uploadUrl, {
            body: file,
            method: "PUT",
        });

        if (!uploadResponse.ok) {
            toast.error(t(keywords.uploadFailed), { id: toastId });
            return null;
        }

        const createDocumentResult = await createDocumentAction({
            ...uploadUrlResult.value.document,
            uploadValidation: uploadUrlResult.value.uploadValidation,
        });

        if (!createDocumentResult.isSuccess) {
            toast.error(
                formValidationService.translateErrorMessageKeyword(
                    createDocumentResult.error.messageKeyword,
                    t,
                ),
                { id: toastId },
            );
            return null;
        }

        toast.success(t(keywords.uploaded), { id: toastId });

        return {
            documentId: createDocumentResult.value.documentId,
            name: uploadUrlResult.value.document.name,
            contentType: uploadUrlResult.value.document.contentType,
            size: uploadUrlResult.value.document.size,
        };
    } catch {
        toast.error(t(keywords.uploadFailed), { id: toastId });
        return null;
    }
}

export const acceptedImageContentTypes = allowedDocumentImageContentTypes;
export const acceptedFileContentTypes = allowedDocumentFileContentTypes;
