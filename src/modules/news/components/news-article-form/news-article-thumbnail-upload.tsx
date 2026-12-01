"use client";

import { IconPhoto, IconTrash } from "@tabler/icons-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    allowedDocumentImageContentTypes,
    calculateFileSha256Hash,
    createDocumentAction,
    createPresignedUploadUrlAction,
    DocumentImageMaxSizeBytes,
    isAllowedDocumentImageContentType,
} from "@/building-blocks/document-client";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";

export function NewsArticleThumbnailUpload({
    articleId,
    initialThumbnailImageUrl = null,
    onRemovedAction,
    onUploadedAction,
}: {
    readonly articleId: string;
    readonly initialThumbnailImageUrl?: string | null;
    readonly onRemovedAction: () => void;
    readonly onUploadedAction: (thumbnailImageId: string) => void;
}) {
    const t = useTranslator();
    const [previewUrl, setPreviewUrl] = useState<string | null>(
        initialThumbnailImageUrl,
    );
    const [isPending, startTransition] = useTransition();
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    return (
        <Field>
            <FieldLabel>{t(str.news.create.thumbnail)}</FieldLabel>
            <div className="flex items-end gap-4">
                <div className="grid h-36 w-64 shrink-0 place-items-center overflow-hidden rounded-md bg-blacks-100 border border-slate-200">
                    {previewUrl ? (
                        <div
                            className="size-full bg-cover bg-center"
                            role="img"
                            style={{
                                backgroundImage: `url("${previewUrl.replaceAll('"', '\\"')}")`,
                            }}
                        />
                    ) : (
                        <IconPhoto className="size-10 text-slate-300" />
                    )}
                </div>
                <div className="flex gap-4">
                    <Button
                        disabled={isPending}
                        emphasis="secondary"
                        onClick={() => inputRef.current?.click()}
                        type="button"
                    >
                        {isPending
                            ? t(str.news.create.thumbnailUploading)
                            : t(str.news.create.thumbnailChoose)}
                    </Button>
                    {previewUrl && (
                        <Button
                            color="red"
                            disabled={isPending}
                            emphasis="tertiary"
                            onClick={() => {
                                setPreviewUrl(null);
                                onRemovedAction();
                                toast.success(
                                    t(str.news.create.thumbnailRemoved),
                                );
                            }}
                            type="button"
                        >
                            <IconTrash />
                            {t(str.news.create.thumbnailRemove)}
                        </Button>
                    )}
                </div>
                <input
                    accept={allowedDocumentImageContentTypes.join(",")}
                    className="sr-only"
                    disabled={isPending}
                    onChange={(event) => {
                        const file = event.currentTarget.files?.[0] ?? null;
                        event.currentTarget.value = "";
                        if (!file) {
                            return;
                        }
                        startTransition(async () => {
                            await uploadThumbnail({
                                articleId,
                                file,
                                onUploadedAction,
                                setPreviewUrl,
                                t,
                            });
                        });
                    }}
                    ref={inputRef}
                    type="file"
                />
            </div>
        </Field>
    );
}

async function uploadThumbnail({
    articleId,
    file,
    onUploadedAction,
    setPreviewUrl,
    t,
}: {
    readonly articleId: string;
    readonly file: File;
    readonly onUploadedAction: (thumbnailImageId: string) => void;
    readonly setPreviewUrl: (url: string) => void;
    readonly t: (key: Keyword) => string;
}): Promise<void> {
    if (
        !isAllowedDocumentImageContentType(file.type) ||
        file.size > DocumentImageMaxSizeBytes
    ) {
        toast.error(t(str.news.create.invalidThumbnail));
        return;
    }

    const toastId = toast.loading(t(str.news.create.thumbnailUploading));

    try {
        const sha256Hash = await calculateFileSha256Hash(file);
        const uploadUrlResult = await createPresignedUploadUrlAction({
            contentType: file.type,
            isPrivate: false,
            name: file.name,
            scopeId: articleId,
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
            toast.error(t(str.news.create.uploadThumbnailFailed), {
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

        setPreviewUrl(URL.createObjectURL(file));
        onUploadedAction(createDocumentResult.value.documentId);
        toast.success(t(str.news.create.thumbnailUploaded), { id: toastId });
    } catch {
        toast.error(t(str.news.create.uploadThumbnailFailed), {
            id: toastId,
        });
    }
}
