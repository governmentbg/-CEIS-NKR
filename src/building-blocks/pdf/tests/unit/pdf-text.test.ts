import { Document, Page } from "@react-pdf/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { pdfSerifFontFamily } from "../../pdf-fonts";
import { PdfText } from "../../pdf-text";
import { renderPdfToBuffer } from "../../render-pdf";
import { codePointHex, toUnicodeMaps } from "./to-unicode-maps";

const fontStyles = [
    {},
    { fontWeight: "bold" },
    { fontStyle: "italic" },
    { fontWeight: "bold", fontStyle: "italic" },
] as const;

const graveAccent = "̀";

async function renderedCodePoints(
    text: string,
    fontStyle: (typeof fontStyles)[number] = {},
): Promise<string> {
    const pdf = await renderPdfToBuffer(
        createElement(
            Document,
            null,
            createElement(
                Page,
                { size: "A4", style: { fontFamily: pdfSerifFontFamily } },
                createElement(PdfText, { style: fontStyle }, text),
            ),
        ),
    );

    return toUnicodeMaps(pdf).join("\n");
}

describe("PdfText", () => {
    describe("success", () => {
        it.each(fontStyles)(
            "draws the accented Bulgarian letters PT Serif has no glyph for in font style %o",
            async (fontStyle) => {
                // Arrange
                const accentedLetters = ["ѝ", "Ѝ", "ѐ", "Ѐ"];

                // Act
                const codePoints = await renderedCodePoints(
                    accentedLetters.join(" "),
                    fontStyle,
                );

                // Assert
                for (const letter of accentedLetters) {
                    expect(codePoints).toContain(`<${codePointHex(letter)}>`);
                }
            },
            30_000,
        );

        it.each(fontStyles)(
            "draws the measurement and comparison signs PT Serif has no glyph for in font style %o",
            async (fontStyle) => {
                // Arrange
                const signs = ["′", "″", "≤", "≥", "≠"];

                // Act
                const codePoints = await renderedCodePoints(
                    signs.join(" "),
                    fontStyle,
                );

                // Assert
                for (const sign of signs) {
                    expect(codePoints).toContain(`<${codePointHex(sign)}>`);
                }
            },
            30_000,
        );

        it("keeps an accented letter and a sign apart when one line takes them from the two fallback subsets", async () => {
            // Arrange
            const accentedLetter = "ѝ";
            const sign = "≤";
            const surroundingLetter = "я";

            // Act
            const codePoints = await renderedCodePoints(
                `${surroundingLetter}${accentedLetter} ${sign} 5`,
            );

            // Assert
            expect(codePoints).toContain(`<${codePointHex(accentedLetter)}>`);
            expect(codePoints).toContain(`<${codePointHex(sign)}>`);
            expect(codePoints).toContain(
                `<${codePointHex(surroundingLetter)}>`,
            );
        }, 30_000);

        it.each([
            { typed: `и${graveAccent}`, composed: "ѝ" },
            { typed: `И${graveAccent}`, composed: "Ѝ" },
            { typed: `е${graveAccent}`, composed: "ѐ" },
        ])(
            "composes $composed typed as a letter followed by a separate stress mark",
            async ({ typed, composed }) => {
                // Arrange / Act
                const codePoints = await renderedCodePoints(
                    `пред ${typed} след`,
                );

                // Assert
                expect(codePoints).toContain(`<${codePointHex(composed)}>`);
                expect(codePoints).not.toContain(
                    `<${codePointHex(graveAccent)}>`,
                );
            },
            30_000,
        );

        it("composes the stress mark in text passed as one of several children", async () => {
            // Arrange
            const composed = "ѝ";
            const document = createElement(
                Document,
                null,
                createElement(
                    Page,
                    { size: "A4", style: { fontFamily: pdfSerifFontFamily } },
                    createElement(
                        PdfText,
                        null,
                        "Мотиви:",
                        " ",
                        `решението и${graveAccent}`,
                        createElement(PdfText, null, " край"),
                    ),
                ),
            );

            // Act
            const pdf = await renderPdfToBuffer(document);

            // Assert
            expect(toUnicodeMaps(pdf).join("\n")).toContain(
                `<${codePointHex(composed)}>`,
            );
        }, 30_000);
    });
});
