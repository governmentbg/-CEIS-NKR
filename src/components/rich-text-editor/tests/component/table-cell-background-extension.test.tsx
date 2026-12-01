import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";

import { createRichTextEditorExtensions } from "../../rich-text-editor-extensions";

const editors: Editor[] = [];

function createEditor(content: string): Editor {
    const editor = new Editor({
        content,
        extensions: createRichTextEditorExtensions({ editable: false }),
    });
    editors.push(editor);

    return editor;
}

function findCellBackground(editor: Editor, nodeName: string): unknown {
    let found: unknown;

    editor.state.doc.descendants((node) => {
        if (node.type.name === nodeName && found === undefined) {
            found = node.attrs.backgroundColor;
        }
    });

    return found;
}

afterEach(() => {
    for (const editor of editors.splice(0)) {
        editor.destroy();
    }
});

describe("table cell background extension", () => {
    describe("success", () => {
        it("reads the background colour of a table cell from its inline style", () => {
            // Arrange
            const content =
                '<table><tbody><tr><td style="background-color: #ffeeaa"><p>Cell</p></td></tr></tbody></table>';

            // Act
            const editor = createEditor(content);

            // Assert
            expect(findCellBackground(editor, "tableCell")).toBe("#ffeeaa");
        });

        it("reads the background colour of a table header from its inline style", () => {
            // Arrange
            const content =
                '<table><tbody><tr><th style="background-color: #ffeeaa"><p>Header</p></th></tr></tbody></table>';

            // Act
            const editor = createEditor(content);

            // Assert
            expect(findCellBackground(editor, "tableHeader")).toBe("#ffeeaa");
        });

        it("writes the background colour of a table cell back into its inline style", () => {
            // Arrange
            const content =
                '<table><tbody><tr><td style="background-color: #ffeeaa"><p>Cell</p></td></tr></tbody></table>';
            const editor = createEditor(content);

            // Act
            const html = editor.getHTML();

            // Assert
            expect(html).toContain("background-color: rgb(255, 238, 170)");
        });

        it("writes no inline style for a table cell without a background colour", () => {
            // Arrange
            const content =
                "<table><tbody><tr><td><p>Cell</p></td></tr></tbody></table>";
            const editor = createEditor(content);

            // Act
            const html = editor.getHTML();

            // Assert
            expect(html).not.toContain("background-color");
        });
    });
});
