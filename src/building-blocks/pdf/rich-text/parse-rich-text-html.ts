import { Parser } from "htmlparser2";

export type RichTextTextNode = {
    readonly kind: "text";
    readonly text: string;
};

export type RichTextElementNode = {
    readonly kind: "element";
    readonly id: number;
    readonly tag: string;
    readonly attributes: Readonly<Record<string, string>>;
    readonly children: readonly RichTextNode[];
};

export type RichTextNode = RichTextTextNode | RichTextElementNode;

type MutableElementNode = {
    readonly kind: "element";
    readonly id: number;
    readonly tag: string;
    readonly attributes: Readonly<Record<string, string>>;
    readonly children: RichTextNode[];
};

export function parseRichTextHtml(html: string): readonly RichTextNode[] {
    const root: MutableElementNode = {
        kind: "element",
        id: 0,
        tag: "#root",
        attributes: {},
        children: [],
    };
    const stack: MutableElementNode[] = [root];
    let lastElementId = 0;
    const currentParent = () => stack.at(-1) ?? root;

    const parser = new Parser(
        {
            onopentag(name, attributes) {
                lastElementId += 1;
                const element: MutableElementNode = {
                    kind: "element",
                    id: lastElementId,
                    tag: name,
                    attributes,
                    children: [],
                };
                currentParent().children.push(element);
                stack.push(element);
            },
            ontext(text) {
                const siblings = currentParent().children;
                const previous = siblings.at(-1);
                if (previous?.kind === "text") {
                    siblings[siblings.length - 1] = {
                        kind: "text",
                        text: previous.text + text,
                    };
                    return;
                }
                siblings.push({ kind: "text", text });
            },
            onclosetag() {
                if (stack.length > 1) {
                    stack.pop();
                }
            },
        },
        { decodeEntities: true, lowerCaseTags: true },
    );

    parser.write(html);
    parser.end();

    return root.children;
}
