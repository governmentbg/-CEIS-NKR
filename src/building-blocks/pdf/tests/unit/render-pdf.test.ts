import { Document, Page } from "@react-pdf/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { pdfSerifFontFamily } from "../../pdf-fonts";
import { PdfText } from "../../pdf-text";
import { renderPdfToBuffer } from "../../render-pdf";
import { codePointHex, toUnicodeMaps } from "./to-unicode-maps";

function renderText(text: string): Promise<Buffer> {
    return renderPdfToBuffer(
        createElement(
            Document,
            null,
            createElement(
                Page,
                { size: "A4", style: { fontFamily: pdfSerifFontFamily } },
                createElement(PdfText, null, text),
            ),
        ),
    );
}

describe("renderPdfToBuffer", () => {
    describe("success", () => {
        it("keeps the code point of a glyph an earlier document embedded only as a component of a composite glyph", async () => {
            // Arrange
            const compositeQuote = "„";
            const componentQuote = "‚";
            const componentQuoteHex = codePointHex(componentQuote);
            await renderText(compositeQuote);

            // Act
            const pdf = await renderText(componentQuote);

            // Assert
            const maps = toUnicodeMaps(pdf);
            expect(
                maps.some((map) => map.includes(`<${componentQuoteHex}>`)),
            ).toBe(true);
            expect(maps.some((map) => map.includes("<>"))).toBe(false);
        }, 30_000);
    });
});
