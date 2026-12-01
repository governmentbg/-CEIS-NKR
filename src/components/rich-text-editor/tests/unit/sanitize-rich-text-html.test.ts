import { describe, expect, it } from "vitest";

import { sanitizeRichTextHtml } from "../../sanitize-rich-text-html";

describe("sanitizeRichTextHtml", () => {
    describe("success", () => {
        it("keeps allowed formatting tags", () => {
            // Arrange
            const html =
                "<p><strong>bold</strong> <em>italic</em> <u>underline</u> <s>strike</s></p>";

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("keeps lists, blockquote, code block, and horizontal rule", () => {
            // Arrange
            const html =
                "<ul><li>one</li></ul><ol><li>two</li></ol><blockquote>quoted</blockquote><pre><code>code</code></pre><hr>";

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toContain("<ul><li>one</li></ul>");
            expect(result).toContain("<ol><li>two</li></ol>");
            expect(result).toContain("<blockquote>quoted</blockquote>");
            expect(result).toContain("<pre><code>code</code></pre>");
            expect(result).toContain("<hr />");
        });

        it("keeps color, font-family, and font-size inline styles on a span", () => {
            // Arrange
            const html =
                '<p><span style="color: #ff0000; font-family: Arial; font-size: 18px;">styled</span></p>';

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toContain("color:#ff0000");
            expect(result).toContain("font-family:Arial");
            expect(result).toContain("font-size:18px");
        });

        it("keeps text-align style on paragraphs and headings", () => {
            // Arrange
            const html =
                '<p style="text-align: center;">centered</p><h2 style="text-align: right;">heading</h2>';

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toContain('style="text-align:center"');
            expect(result).toContain('style="text-align:right"');
        });

        it("keeps mark background-color, color:inherit, and data-color for highlight", () => {
            // Arrange
            const html =
                '<mark data-color="#ffff00" style="background-color: #ffff00; color: inherit;">highlighted</mark>';

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toContain('data-color="#ffff00"');
            expect(result).toContain("background-color:#ffff00");
            expect(result).toContain("color:inherit");
        });

        it("keeps table structure with colspan and rowspan", () => {
            // Arrange
            const html =
                '<table><thead><tr><th colspan="2">Header</th></tr></thead><tbody><tr><td rowspan="2">A</td><td>B</td></tr></tbody></table>';

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toContain('<th colspan="2">Header</th>');
            expect(result).toContain('<td rowspan="2">A</td>');
        });

        it("keeps a link with an allowed scheme, target, and rel", () => {
            // Arrange
            const html =
                '<a href="https://example.com" target="_blank" rel="noopener">link</a>';

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("strips script tags and their content", () => {
            // Arrange
            const html = "<p>safe</p><script>alert('xss')</script>";

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toBe("<p>safe</p>");
        });

        it("strips event handler attributes", () => {
            // Arrange
            const html = "<p onclick=\"alert('xss')\">click me</p>";

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toBe("<p>click me</p>");
        });

        it("strips disallowed tags such as img, iframe, object, and style", () => {
            // Arrange
            const html =
                '<p>safe</p><img src="x"><iframe src="https://example.com"></iframe><object data="x"></object><style>body{color:red}</style>';

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toBe("<p>safe</p>");
        });

        it("strips a javascript: URL from a link href", () => {
            // Arrange
            const html = "<a href=\"javascript:alert('xss')\">click</a>";

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toBe("<a>click</a>");
        });

        it("strips a disallowed inline style property while keeping an allowed one on the same element", () => {
            // Arrange
            const html =
                '<p style="text-align: center; position: fixed;">content</p>';

            // Act
            const result = sanitizeRichTextHtml(html);

            // Assert
            expect(result).toContain("text-align:center");
            expect(result).not.toContain("position");
        });
    });
});
