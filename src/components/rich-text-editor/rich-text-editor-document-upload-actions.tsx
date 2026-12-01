"use client";

import { IconPaperclip, IconPhoto } from "@tabler/icons-react";
import type { Editor } from "@tiptap/react";
import { useRef } from "react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    acceptedFileContentTypes,
    acceptedImageContentTypes,
    uploadDocument,
} from "./document-upload";
import { ToolbarButton } from "./rich-text-editor-toolbar";

export type RichTextEditorDocumentUploadActionsProps = {
    readonly editor: Editor;
    // Groups the uploaded documents for later cleanup/authorization checks
    // (e.g. a draft page id, or an entity id generated before it's saved).
    readonly scopeId: string;
    readonly isPrivate?: boolean;
    // Resolves the URL used as an inserted image's `src` (and, via
    // FileAttachment's own `resolveDownloadHref` option, a file's download
    // href) — each consumer owns the route that serves its documents.
    readonly resolveDocumentUrl: (documentId: string) => string;
};

// Image upload + file attachment upload, ready to drop into any
// RichTextEditor's `extraToolbarActions` slot alongside the matching
// extensions from `createRichTextEditorDocumentExtensions`.
export function RichTextEditorDocumentUploadActions({
    editor,
    scopeId,
    isPrivate = true,
    resolveDocumentUrl,
}: RichTextEditorDocumentUploadActionsProps) {
    return (
        <>
            <ImageUploadButton
                editor={editor}
                isPrivate={isPrivate}
                resolveDocumentUrl={resolveDocumentUrl}
                scopeId={scopeId}
            />
            <FileAttachmentUploadButton
                editor={editor}
                isPrivate={isPrivate}
                scopeId={scopeId}
            />
        </>
    );
}

function ImageUploadButton({
    editor,
    scopeId,
    isPrivate,
    resolveDocumentUrl,
}: {
    readonly editor: Editor;
    readonly scopeId: string;
    readonly isPrivate: boolean;
    readonly resolveDocumentUrl: (documentId: string) => string;
}) {
    const t = useTranslator();
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <>
            <ToolbarButton
                icon={<IconPhoto />}
                label={t(str.richTextEditor.toolbar.image)}
                onClick={() => inputRef.current?.click()}
            />
            <input
                accept={acceptedImageContentTypes.join(",")}
                className="sr-only"
                onChange={async (event) => {
                    const file = event.currentTarget.files?.[0] ?? null;
                    event.currentTarget.value = "";
                    if (!file) {
                        return;
                    }
                    const uploaded = await uploadDocument({
                        file,
                        isPrivate,
                        kind: "image",
                        scopeId,
                        t,
                        keywords: str.richTextEditor.image,
                    });
                    if (!uploaded) {
                        return;
                    }
                    editor
                        .chain()
                        .focus()
                        .setImage({
                            src: resolveDocumentUrl(uploaded.documentId),
                            alt: uploaded.name,
                        })
                        .run();
                }}
                ref={inputRef}
                type="file"
            />
        </>
    );
}

function FileAttachmentUploadButton({
    editor,
    scopeId,
    isPrivate,
}: {
    readonly editor: Editor;
    readonly scopeId: string;
    readonly isPrivate: boolean;
}) {
    const t = useTranslator();
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <>
            <ToolbarButton
                icon={<IconPaperclip />}
                label={t(str.richTextEditor.toolbar.fileAttachment)}
                onClick={() => inputRef.current?.click()}
            />
            <input
                accept={acceptedFileContentTypes.join(",")}
                className="sr-only"
                onChange={async (event) => {
                    const file = event.currentTarget.files?.[0] ?? null;
                    event.currentTarget.value = "";
                    if (!file) {
                        return;
                    }
                    const uploaded = await uploadDocument({
                        file,
                        isPrivate,
                        kind: "file",
                        scopeId,
                        t,
                        keywords: str.richTextEditor.fileAttachment,
                    });
                    if (!uploaded) {
                        return;
                    }
                    editor
                        .chain()
                        .focus()
                        .insertFileAttachment({
                            documentId: uploaded.documentId,
                            fileName: uploaded.name,
                            contentType: uploaded.contentType,
                            size: uploaded.size,
                        })
                        .run();
                }}
                ref={inputRef}
                type="file"
            />
        </>
    );
}
