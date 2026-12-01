"use client";

import type { Editor } from "@tiptap/react";
import { ExternalEmbedPopover } from "@/components/rich-text-editor/external-embed-popover";
import { RichTextEditorDocumentUploadActions } from "@/components/rich-text-editor/rich-text-editor-document-upload-actions";

// The content-library-specific toolbar actions layered onto the shared
// RichTextEditor via its `extraToolbarActions` slot: the generic document
// upload actions (image/file attachment) and external embed, scoped to this
// page's draft content.
export function ContentLibraryRichTextEditorExtraActions({
    editor,
    pageId,
}: {
    readonly editor: Editor;
    readonly pageId: string;
}) {
    return (
        <>
            <RichTextEditorDocumentUploadActions
                editor={editor}
                resolveDocumentUrl={(documentId) =>
                    `/public-content/documents/${documentId}`
                }
                scopeId={pageId}
            />
            <ExternalEmbedPopover editor={editor} />
        </>
    );
}
