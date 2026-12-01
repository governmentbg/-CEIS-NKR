import { describe, expect, it } from "vitest";

import { sanitizeNewsArticleHtml } from "../../application/sanitize-news-article-html";

describe("sanitizeNewsArticleHtml", () => {
    describe("success", () => {
        it("keeps allowed formatting tags", () => {
            // Arrange
            const html =
                "<p><strong>bold</strong> <em>italic</em> <u>underline</u> <s>strike</s></p>";

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("keeps an image with an allowed src, alt, width, and height", () => {
            // Arrange
            const src = "/news/documents/11111111-1111-1111-1111-111111111111";
            const html = `<img src="${src}" alt="A photo" width="200" height="100">`;

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe(
                `<img src="${src}" alt="A photo" width="200" height="100" />`,
            );
        });

        it("keeps the custom file-attachment tag and its data attributes", () => {
            // Arrange
            const html =
                '<nkr-file-attachment data-document-id="11111111-1111-1111-1111-111111111111" data-file-name="report.pdf" data-content-type="application/pdf" data-size="1024"></nkr-file-attachment>';

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("keeps a link with an allowed scheme, target, and rel", () => {
            // Arrange
            const html =
                '<a href="https://example.com" target="_blank" rel="noopener">link</a>';

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("strips script tags and their content", () => {
            // Arrange
            const html = "<p>safe</p><script>alert('xss')</script>";

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe("<p>safe</p>");
        });

        it("strips event handler attributes", () => {
            // Arrange
            const html = "<p onclick=\"alert('xss')\">click me</p>";

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe("<p>click me</p>");
        });

        it("strips disallowed tags such as object, embed, and iframe", () => {
            // Arrange
            const html =
                '<p>safe</p><object data="x"></object><embed src="x"><iframe src="https://example.com"></iframe>';

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe("<p>safe</p>");
        });

        it("strips a javascript: URL from a link href", () => {
            // Arrange
            const html = "<a href=\"javascript:alert('xss')\">click</a>";

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).toBe("<a>click</a>");
        });

        it("strips a javascript: URL from an image src", () => {
            // Arrange
            const html = "<img src=\"javascript:alert('xss')\">";

            // Act
            const result = sanitizeNewsArticleHtml(html);

            // Assert
            expect(result).not.toContain("javascript:");
        });
    });
});
