"use client";

import { RichTextEditor as BaseRichTextEditor } from "@/components/rich-text-editor/rich-text-editor";
import { createNewsArticleExtraExtensions } from "./rich-text-editor-extensions";
import { NewsArticleRichTextEditorExtraActions } from "./rich-text-editor-extra-toolbar";

export function RichTextEditor({
    content,
    articleId,
    onChangeAction,
}: {
    readonly content: string;
    readonly articleId: string;
    readonly onChangeAction: (html: string) => void;
}) {
    return (
        <BaseRichTextEditor
            content={content}
            extraExtensions={createNewsArticleExtraExtensions()}
            extraToolbarActions={(editor) => (
                <NewsArticleRichTextEditorExtraActions
                    articleId={articleId}
                    editor={editor}
                />
            )}
            onChangeAction={onChangeAction}
        />
    );
}
