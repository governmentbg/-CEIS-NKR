import { describe, expect, it } from "vitest";
import { sanitizePreliminaryControlHtml } from "../../application/sanitize-preliminary-control-html";

describe("sanitizePreliminaryControlHtml", () => {
    describe("success", () => {
        it("strips code blocks and inline code but keeps their text", () => {
            // Arrange
            const html =
                "<pre><code>блок</code></pre><p>текст <code>код</code></p>";

            // Act
            const sanitized = sanitizePreliminaryControlHtml(html);

            // Assert
            expect(sanitized).toBe("блок<p>текст код</p>");
        });

        it("strips a span's font family and keeps its colour and font size", () => {
            // Arrange
            const html =
                '<p><span style="font-family:Arial;color:#ff0000;font-size:18px">текст</span></p>';

            // Act
            const sanitized = sanitizePreliminaryControlHtml(html);

            // Assert
            expect(sanitized).toBe(
                '<p><span style="color:#ff0000;font-size:18px">текст</span></p>',
            );
        });
    });
});
