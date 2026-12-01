import { Link, StyleSheet, View } from "@react-pdf/renderer";
import { Fragment, type ReactElement, type ReactNode } from "react";

import { PdfText } from "../pdf-text";
import {
    parseRichTextHtml,
    type RichTextElementNode,
    type RichTextNode,
} from "./parse-rich-text-html";

type PdfStyle = ReturnType<typeof StyleSheet.create>[string];
type TextAlign = (typeof textAlignValues)[number];

type InlineMarks = {
    readonly bold: boolean;
    readonly italic: boolean;
    readonly underline: boolean;
    readonly strike: boolean;
    readonly color?: string;
    readonly fontSize?: number;
    readonly backgroundColor?: string;
};

const noMarks: InlineMarks = {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
};

const baseFontSizePt = 12;
const defaultHighlightColor = "#ffff00";
const linkColor = "#1d4ed8";
const bulletMarkers = ["•", "–"] as const;

const colorPattern =
    /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\))$/;
const fontSizePattern = /^(\d+(?:\.\d+)?)(px|em|rem|%)$/;
const textAlignValues = ["left", "right", "center", "justify"] as const;
const collapsibleWhitespacePattern = /[ \t\n\r\f]+/g;

const fontSizeToPt: Record<string, (amount: number) => number> = {
    px: (amount) => amount * 0.75,
    em: (amount) => amount * baseFontSizePt,
    rem: (amount) => amount * baseFontSizePt,
    "%": (amount) => (amount / 100) * baseFontSizePt,
};

const blockTags = new Set([
    "p",
    "h2",
    "h3",
    "ul",
    "ol",
    "blockquote",
    "hr",
    "table",
]);

const styles = StyleSheet.create({
    paragraph: {
        marginBottom: 6,
    },
    heading2: {
        fontSize: 16,
        fontWeight: "bold",
        marginTop: 6,
        marginBottom: 6,
    },
    heading3: {
        fontSize: 14,
        fontWeight: "bold",
        marginTop: 4,
        marginBottom: 6,
    },
    list: {
        marginBottom: 6,
    },
    listItem: {
        flexDirection: "row",
    },
    listMarker: {
        width: 18,
    },
    listItemContent: {
        flex: 1,
    },
    blockquote: {
        borderLeftWidth: 2,
        borderLeftColor: "#94a3b8",
        paddingLeft: 10,
        marginLeft: 4,
        marginBottom: 6,
    },
    horizontalRule: {
        borderTopWidth: 1,
        borderTopColor: "#64748b",
        marginTop: 6,
        marginBottom: 12,
    },
    table: {
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderColor: "#64748b",
        marginBottom: 6,
    },
    tableRow: {
        flexDirection: "row",
    },
    tableCell: {
        flexBasis: 0,
        borderRightWidth: 1,
        borderBottomWidth: 1,
        borderColor: "#64748b",
        paddingTop: 4,
        paddingHorizontal: 4,
    },
});

const blockStyleByTag: Record<string, PdfStyle> = {
    p: styles.paragraph,
    h2: styles.heading2,
    h3: styles.heading3,
};

// Renders html that has already passed a rich text sanitizer. It is not a
// security boundary: tags and styles it does not know are ignored, keeping
// their text, rather than failing the document.
export function RichTextPdf({ html }: { readonly html: string }): ReactElement {
    return <View>{renderBlocks(parseRichTextHtml(html), 0, noMarks)}</View>;
}

function renderBlocks(
    nodes: readonly RichTextNode[],
    listDepth: number,
    marks: InlineMarks,
): ReactNode[] {
    const output: ReactNode[] = [];
    let inlineRun: RichTextNode[] = [];

    const flushInlineRun = () => {
        if (inlineRun.some(isRenderedInline)) {
            output.push(
                <PdfText
                    key={output.length}
                    style={[styles.paragraph, markStyle(marks)]}
                >
                    {renderInlines(inlineRun, marks)}
                </PdfText>,
            );
        }
        inlineRun = [];
    };

    for (const node of unwrapTransparentBlocks(nodes)) {
        if (node.kind === "element" && blockTags.has(node.tag)) {
            flushInlineRun();
            output.push(
                <Fragment key={output.length}>
                    {renderBlock(node, listDepth, marks)}
                </Fragment>,
            );
        } else {
            inlineRun.push(node);
        }
    }
    flushInlineRun();

    return output;
}

// An element without a block mapping that holds blocks (`div`, or `li`, `tr`,
// `td` outside their container) is dropped and its children take its place, so
// whatever text it holds still renders.
function unwrapTransparentBlocks(
    nodes: readonly RichTextNode[],
): RichTextNode[] {
    return nodes.flatMap((node) =>
        node.kind === "element" &&
        !blockTags.has(node.tag) &&
        containsBlock(node)
            ? unwrapTransparentBlocks(node.children)
            : [node],
    );
}

function containsBlock(node: RichTextElementNode): boolean {
    return node.children.some(
        (child) =>
            child.kind === "element" &&
            (blockTags.has(child.tag) || containsBlock(child)),
    );
}

function isRenderedInline(node: RichTextNode): boolean {
    if (node.kind === "text") {
        return node.text.trim().length > 0;
    }

    return node.tag === "br" || node.children.some(isRenderedInline);
}

function renderBlock(
    node: RichTextElementNode,
    listDepth: number,
    marks: InlineMarks,
): ReactNode {
    switch (node.tag) {
        case "ul":
        case "ol":
            return renderList(node, listDepth, marks);
        case "blockquote":
            return (
                <View style={styles.blockquote}>
                    {renderBlocks(node.children, listDepth, marks)}
                </View>
            );
        case "hr":
            return <View style={styles.horizontalRule} />;
        case "table":
            return renderTable(node, marks);
        default:
            return renderTextBlock(node, marks);
    }
}

function renderTextBlock(
    node: RichTextElementNode,
    marks: InlineMarks,
): ReactNode {
    const blockStyle = blockStyleByTag[node.tag] ?? styles.paragraph;
    const blockMarks =
        node.tag === "h2" || node.tag === "h3"
            ? { ...marks, bold: true }
            : marks;
    const children = node.children.some(isRenderedInline)
        ? renderInlines(node.children, blockMarks)
        : " ";

    return (
        <PdfText
            style={[
                blockStyle,
                markStyle(blockMarks),
                textAlignStyle(node.attributes.style),
            ]}
        >
            {children}
        </PdfText>
    );
}

function renderList(
    node: RichTextElementNode,
    listDepth: number,
    marks: InlineMarks,
): ReactNode {
    const items = node.children.filter(
        (child): child is RichTextElementNode =>
            child.kind === "element" && child.tag === "li",
    );
    const bullet = bulletMarkers[listDepth % bulletMarkers.length];

    return (
        <View style={styles.list}>
            {items.map((item, index) => (
                <View key={item.id} style={styles.listItem}>
                    <PdfText style={[styles.listMarker, markStyle(marks)]}>
                        {node.tag === "ol" ? `${index + 1}.` : bullet}
                    </PdfText>
                    <View style={styles.listItemContent}>
                        {renderBlocks(item.children, listDepth + 1, marks)}
                    </View>
                </View>
            ))}
        </View>
    );
}

function renderTable(node: RichTextElementNode, marks: InlineMarks): ReactNode {
    const rows = collectElements(node.children, "tr");

    return (
        <View style={styles.table}>
            {rows.map((row) => (
                <View key={row.id} style={styles.tableRow} wrap={false}>
                    {collectCells(row.children).map((cell) => (
                        <View
                            key={cell.id}
                            style={[
                                styles.tableCell,
                                { flexGrow: columnSpan(cell) },
                                backgroundColorStyle(cell.attributes.style),
                            ]}
                        >
                            {renderBlocks(
                                cell.children,
                                0,
                                cell.tag === "th"
                                    ? { ...marks, bold: true }
                                    : marks,
                            )}
                        </View>
                    ))}
                </View>
            ))}
        </View>
    );
}

function collectElements(
    nodes: readonly RichTextNode[],
    tag: string,
): RichTextElementNode[] {
    return nodes.flatMap((node) => {
        if (node.kind !== "element") {
            return [];
        }

        return node.tag === tag ? [node] : collectElements(node.children, tag);
    });
}

function collectCells(nodes: readonly RichTextNode[]): RichTextElementNode[] {
    return nodes.filter(
        (node): node is RichTextElementNode =>
            node.kind === "element" && (node.tag === "td" || node.tag === "th"),
    );
}

function columnSpan(cell: RichTextElementNode): number {
    const span = Number.parseInt(cell.attributes.colspan ?? "", 10);

    return Number.isInteger(span) && span > 0 ? span : 1;
}

function renderInlines(
    nodes: readonly RichTextNode[],
    marks: InlineMarks,
): ReactNode[] {
    return nodes.map((node, index) => renderInline(node, marks, index));
}

function renderInline(
    node: RichTextNode,
    marks: InlineMarks,
    key: number,
): ReactNode {
    if (node.kind === "text") {
        return renderText(node.text, marks, key);
    }

    switch (node.tag) {
        case "br":
            return "\n";
        case "strong":
            return renderMarked(node, { ...marks, bold: true }, key);
        case "em":
            return renderMarked(node, { ...marks, italic: true }, key);
        case "u":
            return renderMarked(node, { ...marks, underline: true }, key);
        case "s":
            return renderMarked(node, { ...marks, strike: true }, key);
        case "span":
            return renderMarked(node, { ...marks, ...spanMarks(node) }, key);
        case "mark":
            return renderMarked(
                node,
                { ...marks, backgroundColor: highlightColor(node) },
                key,
            );
        case "a":
            return renderLink(node, marks, key);
        default:
            return (
                <Fragment key={key}>
                    {renderInlines(node.children, marks)}
                </Fragment>
            );
    }
}

// The accumulated marks are applied to the text itself rather than to a Text
// per mark element: @react-pdf drops the decoration of a Text whose parent
// Text holds no string of its own, so <u><s>x</s></u> would lose both lines.
function renderText(text: string, marks: InlineMarks, key: number): ReactNode {
    const collapsedText = text.replace(collapsibleWhitespacePattern, " ");
    const style = markStyle(marks);

    return Object.keys(style).length > 0 ? (
        <PdfText key={key} style={style}>
            {collapsedText}
        </PdfText>
    ) : (
        collapsedText
    );
}

function renderMarked(
    node: RichTextElementNode,
    marks: InlineMarks,
    key: number,
): ReactNode {
    return <Fragment key={key}>{renderInlines(node.children, marks)}</Fragment>;
}

function renderLink(
    node: RichTextElementNode,
    marks: InlineMarks,
    key: number,
): ReactNode {
    const href = node.attributes.href;
    if (!href) {
        return (
            <Fragment key={key}>{renderInlines(node.children, marks)}</Fragment>
        );
    }

    return (
        <Link key={key} src={href}>
            {renderInlines(node.children, {
                ...marks,
                underline: true,
                color: linkColor,
            })}
        </Link>
    );
}

function markStyle(marks: InlineMarks): PdfStyle {
    const style: PdfStyle = {};
    if (marks.bold) {
        style.fontWeight = "bold";
    }
    if (marks.italic) {
        style.fontStyle = "italic";
    }
    const decoration = textDecoration(marks);
    if (decoration) {
        style.textDecoration = decoration;
    }
    if (marks.color) {
        style.color = marks.color;
    }
    if (marks.fontSize !== undefined) {
        style.fontSize = marks.fontSize;
    }
    if (marks.backgroundColor) {
        style.backgroundColor = marks.backgroundColor;
    }

    return style;
}

function textDecoration(marks: InlineMarks): PdfStyle["textDecoration"] {
    if (marks.underline && marks.strike) {
        return "underline line-through";
    }
    if (marks.underline) {
        return "underline";
    }
    if (marks.strike) {
        return "line-through";
    }

    return undefined;
}

function spanMarks(
    node: RichTextElementNode,
): Pick<InlineMarks, "color" | "fontSize"> {
    const declarations = parseStyleAttribute(node.attributes.style);
    const color = declarations.get("color");
    const fontSize = toPdfFontSize(declarations.get("font-size"));

    return {
        ...(color && colorPattern.test(color) ? { color } : {}),
        ...(fontSize === undefined ? {} : { fontSize }),
    };
}

function highlightColor(node: RichTextElementNode): string {
    const backgroundColor = parseStyleAttribute(node.attributes.style).get(
        "background-color",
    );

    return backgroundColor && colorPattern.test(backgroundColor)
        ? backgroundColor
        : defaultHighlightColor;
}

function backgroundColorStyle(style: string | undefined): PdfStyle {
    const backgroundColor = parseStyleAttribute(style).get("background-color");

    return backgroundColor && colorPattern.test(backgroundColor)
        ? { backgroundColor }
        : {};
}

function textAlignStyle(style: string | undefined): PdfStyle {
    const textAlign = parseStyleAttribute(style).get("text-align");

    return isTextAlign(textAlign) ? { textAlign } : {};
}

function isTextAlign(value: string | undefined): value is TextAlign {
    return textAlignValues.some((textAlign) => textAlign === value);
}

function toPdfFontSize(value: string | undefined): number | undefined {
    const match = value ? fontSizePattern.exec(value) : null;
    const amount = match?.[1];
    const unit = match?.[2];
    if (amount === undefined || unit === undefined) {
        return undefined;
    }

    return fontSizeToPt[unit]?.(Number(amount));
}

function parseStyleAttribute(style: string | undefined): Map<string, string> {
    const declarations = new Map<string, string>();

    for (const declaration of (style ?? "").split(";")) {
        const separatorIndex = declaration.indexOf(":");
        if (separatorIndex > 0) {
            declarations.set(
                declaration.slice(0, separatorIndex).trim().toLowerCase(),
                declaration.slice(separatorIndex + 1).trim(),
            );
        }
    }

    return declarations;
}
