import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { ExternalEmbed } from "@/components/rich-text-editor/external-embed-extension";
import { createRichTextEditorExtensions } from "@/components/rich-text-editor/rich-text-editor-extensions";
import {
    createContentLibraryExtraExtensions,
    createRichTextEditorExtensions as createContentLibraryRichTextEditorExtensions,
} from "../../components/page-form/rich-text-editor/rich-text-editor-extensions";

function extensionNames(extensions: readonly { readonly name: string }[]) {
    return extensions.map((extension) => extension.name);
}

describe("createContentLibraryExtraExtensions", () => {
    describe("success", () => {
        it("adds the external embed and a file attachment that downloads through the public content route", () => {
            // Arrange
            const documentId = createUuid();

            // Act
            const [fileAttachment, externalEmbed] =
                createContentLibraryExtraExtensions();

            // Assert
            expect(externalEmbed).toBe(ExternalEmbed);
            expect(
                fileAttachment?.options.resolveDownloadHref(documentId),
            ).toBe(`/public-content/documents/${documentId}`);
        });
    });
});

describe("createRichTextEditorExtensions", () => {
    describe("success", () => {
        it("layers the content library extensions on top of the shared base extensions", () => {
            // Arrange
            const editable = false;

            // Act
            const extensions = createContentLibraryRichTextEditorExtensions({
                editable,
            });

            // Assert
            const baseNames = extensionNames(
                createRichTextEditorExtensions({ editable }),
            );
            const extraNames = extensionNames(
                createContentLibraryExtraExtensions(),
            );
            expect(extensionNames(extensions)).toEqual([
                ...baseNames,
                ...extraNames,
            ]);
        });
    });
});
