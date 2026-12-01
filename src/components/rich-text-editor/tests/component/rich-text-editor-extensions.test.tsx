import type { AnyExtension } from "@tiptap/core";
import { describe, expect, it } from "vitest";

import { createRichTextEditorExtensions } from "../../rich-text-editor-extensions";

function findExtension(
    extensions: readonly AnyExtension[],
    name: string,
): AnyExtension | undefined {
    return extensions.find((extension) => extension.name === name);
}

describe("createRichTextEditorExtensions", () => {
    describe("success", () => {
        it("includes the formatting, image and table extensions every consumer renders", () => {
            // Arrange
            const editable = true;

            // Act
            const extensions = createRichTextEditorExtensions({ editable });

            // Assert
            const names = extensions.map((extension) => extension.name);
            expect(names).toEqual(
                expect.arrayContaining([
                    "starterKit",
                    "highlight",
                    "image",
                    "tableKit",
                    "textAlign",
                ]),
            );
        });

        it("opens links on click only when the editor is read-only", () => {
            // Arrange
            const editable = false;

            // Act
            const extensions = createRichTextEditorExtensions({ editable });

            // Assert
            expect(
                findExtension(extensions, "starterKit")?.options.link
                    .openOnClick,
            ).toBe(true);
        });

        it("keeps links from opening on click in an editable editor", () => {
            // Arrange
            const editable = true;

            // Act
            const extensions = createRichTextEditorExtensions({ editable });

            // Assert
            expect(
                findExtension(extensions, "starterKit")?.options.link
                    .openOnClick,
            ).toBe(false);
        });

        it("turns off the font family, inline code and code block extensions a consumer disables", () => {
            // Arrange
            const disabledFeatures = [
                "fontFamily",
                "code",
                "codeBlock",
            ] as const;

            // Act
            const extensions = createRichTextEditorExtensions({
                editable: true,
                disabledFeatures,
            });

            // Assert
            const starterKitOptions = findExtension(
                extensions,
                "starterKit",
            )?.options;
            expect(starterKitOptions.code).toBe(false);
            expect(starterKitOptions.codeBlock).toBe(false);
            expect(
                findExtension(extensions, "textStyleKit")?.options.fontFamily,
            ).toBe(false);
        });

        it("keeps every base feature when nothing is disabled", () => {
            // Arrange
            const editable = true;

            // Act
            const extensions = createRichTextEditorExtensions({ editable });

            // Assert
            const starterKitOptions = findExtension(
                extensions,
                "starterKit",
            )?.options;
            expect(starterKitOptions.code).not.toBe(false);
            expect(starterKitOptions.codeBlock).not.toBe(false);
            expect(
                findExtension(extensions, "textStyleKit")?.options.fontFamily,
            ).not.toBe(false);
        });
    });
});
