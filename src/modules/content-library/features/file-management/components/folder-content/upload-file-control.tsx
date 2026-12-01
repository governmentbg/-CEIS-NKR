"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    allowedDocumentFileContentTypes,
    calculateFileSha256Hash,
    createDocumentAction,
    createPresignedUploadUrlAction,
    DocumentFileMaxSizeBytes,
    isAllowedDocumentFileContentType,
} from "@/building-blocks/document-client";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";

export function UploadFileControl({
    concedentOrganizationId,
    parentFolderId,
}: {
    readonly concedentOrganizationId: string | null;
    readonly parentFolderId: string;
}) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();

    return (
        <label className="inline-flex h-10 cursor-pointer items-center justify-center rounded bg-[#2b5279] px-4 text-base font-medium text-white transition hover:bg-[#244866] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#f8b711] aria-disabled:cursor-not-allowed aria-disabled:opacity-60">
            <input
                accept={allowedDocumentFileContentTypes.join(",")}
                aria-disabled={isPending}
                className="sr-only"
                disabled={isPending}
                onChange={(event) => {
                    const file = event.currentTarget.files?.[0] ?? null;
                    event.currentTarget.value = "";

                    if (!file) {
                        return;
                    }

                    startTransition(async () => {
                        await uploadFile({
                            concedentOrganizationId,
                            file,
                            parentFolderId,
                            t,
                        });
                    });
                }}
                type="file"
            />
            {isPending
                ? t(str.contentLibrary.uploadFile.uploading)
                : t(str.contentLibrary.uploadFile.choose)}
        </label>
    );
}

async function uploadFile({
    concedentOrganizationId,
    file,
    parentFolderId,
    t,
}: {
    readonly concedentOrganizationId: string | null;
    readonly file: File;
    readonly parentFolderId: string;
    readonly t: (key: Keyword) => string;
}): Promise<void> {
    if (
        !isAllowedDocumentFileContentType(file.type) ||
        file.size > DocumentFileMaxSizeBytes
    ) {
        toast.error(t(str.contentLibrary.uploadFile.invalidFile));
        return;
    }

    const toastId = toast.loading(t(str.contentLibrary.uploadFile.uploading));

    try {
        const sha256Hash = await calculateFileSha256Hash(file);
        const uploadUrlResult = await createPresignedUploadUrlAction({
            contentType: file.type,
            isPrivate: true,
            name: file.name,
            scopeId: parentFolderId,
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
            return;
        }

        const uploadResponse = await fetch(uploadUrlResult.value.uploadUrl, {
            body: file,
            method: "PUT",
        });

        if (!uploadResponse.ok) {
            toast.error(t(str.contentLibrary.uploadFile.uploadFailed), {
                id: toastId,
            });
            return;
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
            return;
        }

        const createFileEntryResult = await createFileEntryAction({
            concedentOrganizationId,
            documentId: createDocumentResult.value.documentId,
            name: file.name,
            parentFolderId,
        });

        if (!createFileEntryResult.isSuccess) {
            toast.error(
                formValidationService.translateErrorMessageKeyword(
                    createFileEntryResult.error.messageKeyword,
                    t,
                ),
                { id: toastId },
            );
            return;
        }

        toast.success(t(str.contentLibrary.uploadFile.uploaded), {
            id: toastId,
        });
    } catch {
        toast.error(t(str.contentLibrary.uploadFile.uploadFailed), {
            id: toastId,
        });
    }
}
