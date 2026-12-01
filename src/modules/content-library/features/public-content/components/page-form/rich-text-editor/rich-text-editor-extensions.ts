import type { AnyExtension } from "@tiptap/core";
import { ExternalEmbed } from "@/components/rich-text-editor/external-embed-extension";
import { FileAttachment } from "@/components/rich-text-editor/file-attachment-extension";
import { createRichTextEditorExtensions as createBaseRichTextEditorExtensions } from "@/components/rich-text-editor/rich-text-editor-extensions";

// Content-library's own nodes, layered onto the shared base editor via its
// `extraExtensions` prop (the interactive RichTextEditor) or spread directly
// (the read-only page renderer below). Image is already part of the base
// extension set. ExternalEmbed is used as-is; FileAttachment is configured
// with content-library's own document-download route.
export function createContentLibraryExtraExtensions(): AnyExtension[] {
    return [
        FileAttachment.configure({
            resolveDownloadHref: (documentId) =>
                `/public-content/documents/${documentId}`,
        }),
        ExternalEmbed,
    ];
}

// Content-library's full extension set (shared base + its own extras). Used
// by the read-only page renderer, so it stays in sync with whatever
// tags/marks a saved content page's HTML may contain.
export function createRichTextEditorExtensions({
    editable,
}: {
    readonly editable: boolean;
}): AnyExtension[] {
    return [
        ...createBaseRichTextEditorExtensions({ editable }),
        ...createContentLibraryExtraExtensions(),
    ];
}
