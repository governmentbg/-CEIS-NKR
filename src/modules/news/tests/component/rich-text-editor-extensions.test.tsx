import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { createRichTextEditorExtensions as createBaseRichTextEditorExtensions } from "@/components/rich-text-editor/rich-text-editor-extensions";
import {
    createNewsArticleExtraExtensions,
    createRichTextEditorExtensions,
} from "../../components/news-article-form/rich-text-editor/rich-text-editor-extensions";

function extensionNames(extensions: readonly { readonly name: string }[]) {
    return extensions.map((extension) => extension.name);
}

describe("createNewsArticleExtraExtensions", () => {
    describe("success", () => {
        it("adds a file attachment that downloads through the news document route", () => {
            // Arrange
            const documentId = createUuid();

            // Act
            const [fileAttachment] = createNewsArticleExtraExtensions();

            // Assert
            expect(
                fileAttachment?.options.resolveDownloadHref(documentId),
            ).toBe(`/news/documents/${documentId}`);
        });
    });
});

describe("createRichTextEditorExtensions", () => {
    describe("success", () => {
        it("layers the news extensions on top of the shared base extensions", () => {
            // Arrange
            const editable = true;

            // Act
            const extensions = createRichTextEditorExtensions({ editable });

            // Assert
            expect(extensionNames(extensions)).toEqual([
                ...extensionNames(
                    createBaseRichTextEditorExtensions({ editable }),
                ),
                ...extensionNames(createNewsArticleExtraExtensions()),
            ]);
        });
    });
});
