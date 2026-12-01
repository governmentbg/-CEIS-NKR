"use client";

import type { AnyExtension } from "@tiptap/core";
import { Placeholder } from "@tiptap/extensions";
import { type Editor, EditorContent, useEditor } from "@tiptap/react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    createRichTextEditorExtensions,
    type RichTextEditorFeature,
} from "./rich-text-editor-extensions";
import {
    FileAttachmentBubbleMenu,
    ImageBubbleMenu,
    RichTextEditorToolbar,
    TableBubbleMenu,
} from "./rich-text-editor-toolbar";

export function RichTextEditor({
    content,
    onChangeAction,
    extraExtensions = [],
    extraToolbarActions,
    disabledFeatures,
}: {
    readonly content: string;
    readonly onChangeAction: (html: string) => void;
    // Extra tiptap extensions layered on top of the base set (e.g.
    // content-library's image/file-attachment/embed nodes). The base editor
    // stays free of any module-specific concept.
    readonly extraExtensions?: AnyExtension[];
    // Rendered at the end of the toolbar, behind a divider. Receives the
    // live editor instance since these actions call `editor.chain()...`
    // themselves (see RichTextEditorToolbar).
    readonly extraToolbarActions?: (editor: Editor) => React.ReactNode;
    // Turns off base features a consumer cannot render, e.g. a PDF that has
    // only one registered font and no monospace font. Defaults to none.
    readonly disabledFeatures?: ReadonlyArray<RichTextEditorFeature>;
}) {
    const t = useTranslator();

    const editor = useEditor({
        editorProps: {
            attributes: {
                class: "nkr-rich-text-editor px-3 py-2 focus:outline-none",
            },
        },
        extensions: [
            ...createRichTextEditorExtensions({
                editable: true,
                disabledFeatures,
            }),
            ...extraExtensions,
            Placeholder.configure({
                placeholder: t(str.richTextEditor.placeholder),
            }),
        ],
        content,
        immediatelyRender: false,
        onUpdate: ({ editor: updatedEditor }) => {
            onChangeAction(updatedEditor.getHTML());
        },
    });

    return (
        <div className="grid gap-2 rounded-md border border-slate-200">
            <RichTextEditorToolbar
                disabledFeatures={disabledFeatures}
                editor={editor}
                extraActions={extraToolbarActions}
            />
            <TableBubbleMenu editor={editor} />
            <ImageBubbleMenu editor={editor} />
            <FileAttachmentBubbleMenu editor={editor} />
            <EditorContent
                aria-label={t(str.richTextEditor.placeholder)}
                editor={editor}
            />
        </div>
    );
}
