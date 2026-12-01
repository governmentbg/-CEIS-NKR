import { getStyleProperty } from "@tiptap/core";
import { TableCell, TableHeader } from "@tiptap/extension-table";

function backgroundColorAttribute() {
    return {
        backgroundColor: {
            default: null,
            parseHTML: (element: HTMLElement) => {
                const value =
                    getStyleProperty(element, "background-color") ??
                    element.style.backgroundColor;
                return value.replaceAll(/['"]+/g, "");
            },
            renderHTML: (attributes: { backgroundColor?: string | null }) => {
                if (!attributes.backgroundColor) {
                    return {};
                }
                return {
                    style: `background-color: ${attributes.backgroundColor}`,
                };
            },
        },
    };
}

export const TableCellWithBackground = TableCell.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
            ...backgroundColorAttribute(),
        };
    },
});

export const TableHeaderWithBackground = TableHeader.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
            ...backgroundColorAttribute(),
        };
    },
});
