"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { createRichTextEditorExtensions } from "../page-form/rich-text-editor/rich-text-editor-extensions";

export function PublicContentPageBody({
    content,
}: {
    readonly content: string;
}) {
    const editor = useEditor({
        editorProps: {
            attributes: {
                class: "nkr-rich-text-editor",
            },
        },
        editable: false,
        extensions: createRichTextEditorExtensions({ editable: false }),
        content,
        immediatelyRender: false,
    });

    return <EditorContent editor={editor} />;
}
