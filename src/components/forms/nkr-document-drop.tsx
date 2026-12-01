"use client";

import { IconUpload, IconX } from "@tabler/icons-react";
import { useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    type AllowedDocumentFileOrArchiveContentType,
    calculateFileSha256Hash,
    createDocumentAction,
    createPresignedUploadUrlAction,
    DocumentFileMaxSizeBytes,
} from "@/building-blocks/document-client";
import { splitFileName } from "@/building-blocks/domain/file-name";
import type { ResultError } from "@/building-blocks/domain/result";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { useFieldError } from "@/components/forms/form-error-context";
import { cn } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel } from "@/components/ui/field";

type NkrDocumentDropProps = {
    readonly scopeId: string;
    readonly onUploadedAction: (documentId: string, file: File) => void;
    readonly onClearAction?: () => void;
    readonly name?: string;
    readonly label?: React.ReactNode;
    readonly accept?: readonly AllowedDocumentFileOrArchiveContentType[];
    readonly hint?: string;
    readonly maxSizeBytes?: number;
    readonly isPrivate?: boolean;
    readonly disabled?: boolean;
    readonly required?: boolean;
    readonly showRequiredMark?: boolean;
    readonly resultError?: ResultError | null;
    // Accepts several files per pick or drop and reports each one through
    // `onUploadedAction` as it lands. The drop zone then stays open for the next
    // batch instead of showing the uploaded file, because the caller owns the
    // list.
    readonly multiple?: boolean;
    // How many more files the caller can take; a larger selection is cut to
    // this many and the user is told. Only meaningful with `multiple`.
    readonly maxFiles?: number;
};

// Windows browsers report an empty or generic type for archives when no
// archiver has registered one, so the extension stands in for it. The picker
// also needs the extensions: without a registered type it cannot map an
// archive MIME type to a filter and hides the files.
const archiveContentTypeByExtension: Readonly<
    Record<string, AllowedDocumentFileOrArchiveContentType>
> = {
    rar: "application/vnd.rar",
    zip: "application/zip",
};

const archiveContentTypeAliases: Readonly<
    Record<string, AllowedDocumentFileOrArchiveContentType>
> = {
    "application/x-rar": "application/vnd.rar",
};

const genericContentType = "application/octet-stream";

const defaultAcceptedContentTypes: readonly AllowedDocumentFileOrArchiveContentType[] =
    [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

function resolveContentType(file: File): string {
    if (file.type && file.type !== genericContentType) {
        return archiveContentTypeAliases[file.type] ?? file.type;
    }

    const extension = splitFileName(file.name).extension?.toLowerCase() ?? "";

    return archiveContentTypeByExtension[extension] ?? "";
}

function acceptedArchiveExtensions(
    accept: readonly AllowedDocumentFileOrArchiveContentType[],
): string[] {
    return Object.entries(archiveContentTypeByExtension)
        .filter(([, contentType]) => accept.includes(contentType))
        .map(([extension]) => `.${extension}`);
}

type UploadState =
    | { readonly kind: "idle" }
    | { readonly kind: "uploaded"; readonly fileName: string };

function NkrDocumentDrop({
    scopeId,
    onUploadedAction,
    onClearAction,
    name,
    label,
    accept = defaultAcceptedContentTypes,
    hint,
    maxSizeBytes = DocumentFileMaxSizeBytes,
    isPrivate = true,
    disabled = false,
    required,
    showRequiredMark = required,
    resultError,
    multiple = false,
    maxFiles,
}: NkrDocumentDropProps) {
    const t = useTranslator();
    const inputRef = useRef<HTMLInputElement>(null);
    const generatedId = useId();
    const labelId = `${generatedId}-label`;
    const promptId = `${generatedId}-prompt`;
    const hintId = `${generatedId}-hint`;
    const errorId = `${generatedId}-error`;
    const [isPending, startTransition] = useTransition();
    const [isDragActive, setIsDragActive] = useState(false);
    const [state, setState] = useState<UploadState>({ kind: "idle" });

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const isBusy = disabled || isPending;
    const hasError = Boolean(error);
    const acceptAttribute = [
        ...accept,
        ...acceptedArchiveExtensions(accept),
    ].join(",");
    const prompt = t(
        multiple ? str.core.fileDrop.promptMultiple : str.core.fileDrop.prompt,
    );

    function isAcceptedFile(file: File): boolean {
        return (
            accept.includes(
                resolveContentType(
                    file,
                ) as AllowedDocumentFileOrArchiveContentType,
            ) && file.size <= maxSizeBytes
        );
    }

    function handleFiles(candidates: readonly File[]) {
        const selected = multiple ? candidates : candidates.slice(0, 1);
        let files = selected.filter(isAcceptedFile);

        if (files.length < selected.length) {
            toast.error(t(str.core.fileDrop.invalidFile));
        }

        if (multiple && maxFiles !== undefined && files.length > maxFiles) {
            toast.error(t(str.core.validation.maxCount, { max: maxFiles }));
            files = files.slice(0, maxFiles);
        }

        if (files.length === 0) {
            return;
        }

        startTransition(async () => {
            await uploadAll(files);
        });
    }

    // One progress toast for the whole batch; the first failure replaces it
    // with the error and stops the batch, so what did land is exactly what the
    // caller was told about.
    async function uploadAll(files: readonly File[]) {
        const toastId = toast.loading(t(str.core.fileDrop.uploading));

        for (const file of files) {
            if (!(await upload(file, toastId))) {
                return;
            }
        }

        toast.success(
            t(
                files.length > 1
                    ? str.core.fileDrop.filesUploaded
                    : str.core.fileDrop.uploaded,
            ),
            { id: toastId },
        );
    }

    async function upload(file: File, toastId: string | number) {
        try {
            const contentType = resolveContentType(file);
            const sha256Hash = await calculateFileSha256Hash(file);
            const uploadUrlResult = await createPresignedUploadUrlAction({
                contentType,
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
                return false;
            }

            const uploadResponse = await fetch(
                uploadUrlResult.value.uploadUrl,
                {
                    body: file,
                    headers: { "Content-Type": contentType },
                    method: "PUT",
                },
            );

            if (!uploadResponse.ok) {
                toast.error(t(str.core.fileDrop.uploadFailed), { id: toastId });
                return false;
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
                return false;
            }

            if (!multiple) {
                setState({ kind: "uploaded", fileName: file.name });
            }
            onUploadedAction(createDocumentResult.value.documentId, file);

            return true;
        } catch {
            toast.error(t(str.core.fileDrop.uploadFailed), { id: toastId });

            return false;
        }
    }

    function clear() {
        setState({ kind: "idle" });
        onClearAction?.();
    }

    if (state.kind === "uploaded") {
        return (
            <div className="grid min-w-0 gap-1">
                {label && (
                    <FieldLabel
                        id={labelId}
                        showRequiredMark={showRequiredMark}
                        requiredLabel={
                            required || showRequiredMark
                                ? t(str.core.field.required)
                                : undefined
                        }
                    >
                        {label}
                    </FieldLabel>
                )}
                <div
                    aria-describedby={hasError ? errorId : undefined}
                    className="flex min-w-0 items-center gap-2"
                    data-invalid={hasError || undefined}
                >
                    <FileTypeIcon
                        className={cn("size-5", hasError && "text-destructive")}
                        fileName={state.fileName}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-blue-900">
                        {state.fileName}
                    </span>
                    <Button
                        aria-label={t(str.core.fileDrop.remove)}
                        color="red"
                        disabled={isBusy}
                        emphasis="tertiary"
                        onClick={clear}
                        size="icon-sm"
                        type="button"
                    >
                        <IconX aria-hidden="true" />
                    </Button>
                </div>
                {hasError && <FieldError id={errorId}>{error}</FieldError>}
            </div>
        );
    }

    return (
        <div className="grid gap-1">
            {label && (
                <FieldLabel
                    id={labelId}
                    showRequiredMark={showRequiredMark}
                    requiredLabel={
                        required || showRequiredMark
                            ? t(str.core.field.required)
                            : undefined
                    }
                >
                    {label}
                </FieldLabel>
            )}
            {/* The file input is sr-only and untabbable so the drop zone can be
                styled and accept drags, so this button is the control: it takes
                the label, the invalid state and the described-by. */}
            <button
                aria-describedby={[hintId, hasError && errorId]
                    .filter(Boolean)
                    .join(" ")}
                aria-invalid={hasError || undefined}
                aria-labelledby={[label && labelId, promptId]
                    .filter(Boolean)
                    .join(" ")}
                className={cn(
                    "flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-blue-200 bg-blacks-50 p-6 text-center transition hover:border-blue-500 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500",
                    isDragActive && "border-blue-500 bg-blue-50",
                    hasError && "border-destructive",
                    isBusy &&
                        "cursor-not-allowed opacity-60 hover:border-blue-200 hover:bg-blacks-50",
                )}
                data-invalid={hasError || undefined}
                disabled={isBusy}
                onClick={() => inputRef.current?.click()}
                onDragLeave={(event) => {
                    event.preventDefault();
                    setIsDragActive(false);
                }}
                onDragOver={(event) => {
                    event.preventDefault();
                    if (!isBusy) {
                        setIsDragActive(true);
                    }
                }}
                onDrop={(event) => {
                    event.preventDefault();
                    setIsDragActive(false);
                    if (isBusy) {
                        return;
                    }
                    handleFiles(Array.from(event.dataTransfer.files ?? []));
                }}
                type="button"
            >
                <IconUpload
                    aria-hidden="true"
                    className="pointer-events-none size-6 text-blue-900"
                />
                <span
                    id={promptId}
                    className="pointer-events-none text-sm font-bold text-blue-900 underline underline-offset-4"
                >
                    {isPending ? t(str.core.fileDrop.uploading) : prompt}
                </span>
                <span
                    id={hintId}
                    className="pointer-events-none text-xs text-muted-foreground"
                >
                    {hint ?? t(str.core.fileDrop.hint)}
                </span>
            </button>
            {/* Named, not hidden from the accessibility tree: the button opens
                this input with .click(), so focus can land on it and an
                aria-hidden control would then be focused but unannounced. */}
            <input
                accept={acceptAttribute}
                aria-label={prompt}
                className="sr-only"
                disabled={isBusy}
                multiple={multiple}
                onChange={(event) => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = "";
                    handleFiles(files);
                }}
                ref={inputRef}
                type="file"
                tabIndex={-1}
            />
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
        </div>
    );
}

export type { NkrDocumentDropProps };
export { NkrDocumentDrop };
