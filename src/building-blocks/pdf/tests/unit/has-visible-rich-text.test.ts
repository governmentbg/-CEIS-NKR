import { describe, expect, it } from "vitest";
import { hasVisibleRichText } from "../../rich-text/has-visible-rich-text";

describe("hasVisibleRichText", () => {
    describe("success", () => {
        it("returns true for text nested inside inline marks", () => {
            // Arrange
            const html = "<p><strong><em>Становище</em></strong></p>";

            // Act
            const visible = hasVisibleRichText(html);

            // Assert
            expect(visible).toBe(true);
        });

        it("returns false for empty paragraphs, line breaks, a rule and non-breaking spaces", () => {
            // Arrange
            const html = "<p></p><p><br></p><hr><p>&nbsp; </p>";

            // Act
            const visible = hasVisibleRichText(html);

            // Assert
            expect(visible).toBe(false);
        });

        it("returns false for an empty string", () => {
            // Arrange
            const html = "";

            // Act
            const visible = hasVisibleRichText(html);

            // Assert
            expect(visible).toBe(false);
        });
    });
});
