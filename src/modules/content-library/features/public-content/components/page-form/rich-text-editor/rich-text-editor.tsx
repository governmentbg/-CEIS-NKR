"use client";

import { RichTextEditor as BaseRichTextEditor } from "@/components/rich-text-editor/rich-text-editor";
import { createContentLibraryExtraExtensions } from "./rich-text-editor-extensions";
import { ContentLibraryRichTextEditorExtraActions } from "./rich-text-editor-extra-toolbar";

export function RichTextEditor({
    content,
    pageId,
    onChangeAction,
}: {
    readonly content: string;
    readonly pageId: string;
    readonly onChangeAction: (html: string) => void;
}) {
    return (
        <BaseRichTextEditor
            content={content}
            extraExtensions={createContentLibraryExtraExtensions()}
            extraToolbarActions={(editor) => (
                <ContentLibraryRichTextEditorExtraActions
                    editor={editor}
                    pageId={pageId}
                />
            )}
            onChangeAction={onChangeAction}
        />
    );
}
