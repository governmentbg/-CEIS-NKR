import { parseRichTextHtml, type RichTextNode } from "./parse-rich-text-html";

export function hasVisibleRichText(html: string): boolean {
    return parseRichTextHtml(html).some(hasVisibleText);
}

function hasVisibleText(node: RichTextNode): boolean {
    if (node.kind === "text") {
        return node.text.trim().length > 0;
    }

    return node.children.some(hasVisibleText);
}
