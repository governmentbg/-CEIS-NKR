"use client";

import type { Editor } from "@tiptap/react";
import { RichTextEditorDocumentUploadActions } from "@/components/rich-text-editor/rich-text-editor-document-upload-actions";

export function NewsArticleRichTextEditorExtraActions({
    editor,
    articleId,
}: {
    readonly editor: Editor;
    readonly articleId: string;
}) {
    return (
        <RichTextEditorDocumentUploadActions
            editor={editor}
            resolveDocumentUrl={(documentId) => `/news/documents/${documentId}`}
            scopeId={articleId}
        />
    );
}
