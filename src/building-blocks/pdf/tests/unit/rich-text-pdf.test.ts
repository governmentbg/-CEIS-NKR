import { Document, Link, Page, View } from "@react-pdf/renderer";
import {
    createElement,
    Fragment,
    isValidElement,
    type ReactElement,
    type ReactNode,
} from "react";
import { describe, expect, it } from "vitest";
import { PdfText } from "../../pdf-text";
import { renderPdfToBuffer } from "../../render-pdf";
import { RichTextPdf } from "../../rich-text/rich-text-pdf";

type AnyElement = ReactElement<{
    readonly children?: ReactNode;
    readonly style?: unknown;
    readonly src?: string;
}>;

function childrenOf(node: ReactNode): ReactNode[] {
    if (Array.isArray(node)) {
        return node.flatMap(childrenOf);
    }
    if (isValidElement<{ readonly children?: ReactNode }>(node)) {
        return node.type === Fragment
            ? childrenOf(node.props.children)
            : [node];
    }

    return node === null || node === undefined || node === false ? [] : [node];
}

function descendants(node: ReactNode): AnyElement[] {
    return childrenOf(node).flatMap((child) =>
        isValidElement(child)
            ? [
                  child as AnyElement,
                  ...descendants((child as AnyElement).props.children),
              ]
            : [],
    );
}

function textOf(node: ReactNode): string {
    return childrenOf(node)
        .map((child) =>
            isValidElement(child)
                ? textOf((child as AnyElement).props.children)
                : String(child),
        )
        .join("");
}

function flattenStyle(style: unknown): Record<string, unknown> {
    if (Array.isArray(style)) {
        return Object.assign({}, ...style.map(flattenStyle));
    }

    return (style as Record<string, unknown> | undefined) ?? {};
}

function renderTree(html: string): AnyElement[] {
    return descendants(RichTextPdf({ html }));
}

function renderBlocks(html: string): AnyElement[] {
    const root = RichTextPdf({ html }) as AnyElement;

    return childrenOf(root.props.children) as AnyElement[];
}

function textElementWithText(
    elements: readonly AnyElement[],
    text: string,
): AnyElement | undefined {
    return elements.find(
        (element) =>
            element.type === PdfText &&
            childrenOf(element.props.children).includes(text),
    );
}

describe("RichTextPdf", () => {
    describe("success", () => {
        it("combines nested inline marks into one text style", () => {
            // Arrange
            const markedText = "важно";
            const html = `<p><strong><em><u><s>${markedText}</s></u></em></strong></p>`;

            // Act
            const elements = renderTree(html);

            // Assert
            const marked = textElementWithText(elements, markedText);
            expect(flattenStyle(marked?.props.style)).toEqual({
                fontWeight: "bold",
                fontStyle: "italic",
                textDecoration: "underline line-through",
            });
        });

        it("maps a span's colour and converts px and em font sizes to points", () => {
            // Arrange
            const pixelText = "пиксели";
            const emText = "em";
            const color = "#ff0000";
            const html = `<p><span style="color: ${color}; font-size: 16px">${pixelText}</span><span style="font-size: 1.5em">${emText}</span></p>`;

            // Act
            const elements = renderTree(html);

            // Assert
            expect(
                flattenStyle(
                    textElementWithText(elements, pixelText)?.props.style,
                ),
            ).toEqual({ color, fontSize: 12 });
            expect(
                flattenStyle(
                    textElementWithText(elements, emText)?.props.style,
                ),
            ).toEqual({ fontSize: 18 });
        });

        it("gives a highlight its own background colour and a bare mark the default", () => {
            // Arrange
            const coloredText = "оцветено";
            const plainText = "маркирано";
            const backgroundColor = "#bbf7d0";
            const html = `<p><mark style="background-color: ${backgroundColor}; color: inherit">${coloredText}</mark><mark>${plainText}</mark></p>`;

            // Act
            const elements = renderTree(html);

            // Assert
            expect(
                flattenStyle(
                    textElementWithText(elements, coloredText)?.props.style,
                ).backgroundColor,
            ).toBe(backgroundColor);
            expect(
                flattenStyle(
                    textElementWithText(elements, plainText)?.props.style,
                ).backgroundColor,
            ).toBe("#ffff00");
        });

        it("honours a paragraph's justify alignment and keeps a line break", () => {
            // Arrange
            const html =
                '<p style="text-align: justify">първи ред<br>втори ред</p>';

            // Act
            const [paragraph] = renderTree(html).filter(
                (element) => element.type === PdfText,
            );

            // Assert
            expect(flattenStyle(paragraph?.props.style).textAlign).toBe(
                "justify",
            );
            expect(textOf(paragraph?.props.children)).toBe(
                "първи ред\nвтори ред",
            );
        });

        it("renders headings bold at their own size and an empty paragraph as a blank line", () => {
            // Arrange
            const headingText = "СТАНОВИЩЕ";
            const html = `<h2>${headingText}</h2><p></p>`;

            // Act
            const [heading, emptyParagraph] = renderBlocks(html);

            // Assert
            expect(flattenStyle(heading?.props.style)).toMatchObject({
                fontSize: 16,
                fontWeight: "bold",
            });
            expect(textOf(heading?.props.children)).toBe(headingText);
            expect(textOf(emptyParagraph?.props.children)).toBe(" ");
        });

        it("renders a link as a clickable link around its text", () => {
            // Arrange
            const href = "https://www.strategy.bg/";
            const linkText = "Портал";
            const html = `<p><a href="${href}" target="_blank">${linkText}</a></p>`;

            // Act
            const link = renderTree(html).find(
                (element) => element.type === Link,
            );

            // Assert
            expect(link?.props.src).toBe(href);
            expect(textOf(link?.props.children)).toBe(linkText);
        });

        it("marks nested bullet lists per level and numbers an ordered list", () => {
            // Arrange
            const html =
                "<ul><li><p>първо</p><ul><li><p>вложено</p></li></ul></li></ul><ol><li><p>а</p></li><li><p>б</p></li></ol>";

            // Act
            const elements = renderTree(html);

            // Assert
            const markers = elements
                .filter((element) => element.type === PdfText)
                .map((element) => textOf(element.props.children))
                .filter((text) => ["•", "–", "1.", "2."].includes(text));
            expect(markers).toEqual(["•", "–", "1.", "2."]);
        });

        it("widens a cell by its colspan, bolds header cells and keeps a cell background", () => {
            // Arrange
            const headerText = "Заглавие";
            const backgroundColor = "#eeeeee";
            const html = `<table><tbody><tr><th colspan="2"><p>${headerText}</p></th></tr><tr><td><p>а</p></td><td style="background-color: ${backgroundColor}"><p>б</p></td></tr></tbody></table>`;

            // Act
            const elements = renderTree(html);

            // Assert
            const rows = elements.filter(
                (element) =>
                    element.type === View &&
                    flattenStyle(element.props.style).flexDirection === "row",
            );
            const cellStyles = rows.map((row) =>
                childrenOf(row.props.children).map((cell) =>
                    flattenStyle((cell as AnyElement).props.style),
                ),
            );
            expect(cellStyles.map((cells) => cells.length)).toEqual([1, 2]);
            expect(cellStyles[0]?.[0]?.flexGrow).toBe(2);
            expect(cellStyles[1]?.[0]?.flexGrow).toBe(1);
            expect(cellStyles[1]?.[1]?.backgroundColor).toBe(backgroundColor);
            expect(
                flattenStyle(
                    textElementWithText(elements, headerText)?.props.style,
                ).fontWeight,
            ).toBe("bold");
        });

        it("ignores unknown tags and styles but keeps their text", () => {
            // Arrange
            const html =
                '<div><p>блок</p></div><p><custom>вграден</custom><span style="font-family: Arial">шрифт</span></p>';

            // Act
            const text = textOf(RichTextPdf({ html }));

            // Assert
            expect(text).toBe("блоквграденшрифт");
        });

        it("renders a mixed Cyrillic and Latin document to a PDF", async () => {
            // Arrange
            const html =
                '<h2 style="text-align: center">СТАНОВИЩЕ</h2><p>По чл. 71, ал. 1 <em>курсив</em> <strong><em>удебелен курсив</em></strong> <a href="https://example.bg">връзка</a></p><ul><li><p>точка</p></li></ul><table><tbody><tr><td><p>клетка</p></td></tr></tbody></table><blockquote><p>цитат</p></blockquote><hr>';

            // Act
            const pdf = await renderPdfToBuffer(
                createElement(
                    Document,
                    null,
                    createElement(
                        Page,
                        { size: "A4" },
                        createElement(RichTextPdf, { html }),
                    ),
                ),
            );

            // Assert
            expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
        }, 30_000);
    });
});
