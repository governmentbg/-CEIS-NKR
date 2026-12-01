import type { AnyExtension } from "@tiptap/core";
import { FileAttachment } from "@/components/rich-text-editor/file-attachment-extension";
import { createRichTextEditorExtensions as createBaseRichTextEditorExtensions } from "@/components/rich-text-editor/rich-text-editor-extensions";

// Image is already part of the base extension set (see
// rich-text-editor-extensions.ts); this only adds news' own configuration.
export function createNewsArticleExtraExtensions(): AnyExtension[] {
    return [
        FileAttachment.configure({
            resolveDownloadHref: (documentId) =>
                `/news/documents/${documentId}`,
        }),
    ];
}

export function createRichTextEditorExtensions({
    editable,
}: {
    readonly editable: boolean;
}): AnyExtension[] {
    return [
        ...createBaseRichTextEditorExtensions({ editable }),
        ...createNewsArticleExtraExtensions(),
    ];
}
