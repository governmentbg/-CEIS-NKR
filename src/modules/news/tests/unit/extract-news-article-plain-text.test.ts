import { describe, expect, it } from "vitest";

import { extractNewsArticlePlainText } from "../../application/extract-news-article-plain-text";

describe("extractNewsArticlePlainText", () => {
    describe("success", () => {
        it("strips tags and keeps the inner text", () => {
            // Arrange
            const html = "<p><strong>Critical</strong> update today</p>";

            // Act
            const result = extractNewsArticlePlainText(html);

            // Assert
            expect(result).toBe("Critical update today");
        });

        it("keeps adjacent block elements' text as separate words", () => {
            // Arrange
            const html = "<p>One</p><p>Two</p>";

            // Act
            const result = extractNewsArticlePlainText(html);

            // Assert
            expect(result).toBe("One Two");
        });

        it("decodes common HTML entities", () => {
            // Arrange
            const html = "<p>AT&amp;T &lt;division&gt; &quot;east&quot;</p>";

            // Act
            const result = extractNewsArticlePlainText(html);

            // Assert
            expect(result).toBe('AT&T <division> "east"');
        });

        it("collapses runs of whitespace into a single space", () => {
            // Arrange
            const html = "<p>Line one</p>\n\n   <p>Line   two</p>";

            // Act
            const result = extractNewsArticlePlainText(html);

            // Assert
            expect(result).toBe("Line one Line two");
        });

        it("keeps text separated by a line break as separate words", () => {
            // Arrange
            const html = "<p>One<br>Two</p>";

            // Act
            const result = extractNewsArticlePlainText(html);

            // Assert
            expect(result).toBe("One Two");
        });

        it("drops an image, keeping only surrounding text", () => {
            // Arrange
            const html =
                '<p>Before</p><img src="/news/documents/1" alt="A photo"><p>After</p>';

            // Act
            const result = extractNewsArticlePlainText(html);

            // Assert
            expect(result).toBe("Before After");
        });

        it("returns an empty string for content with no text", () => {
            // Arrange
            const html = '<img src="/news/documents/1" alt="A photo">';

            // Act
            const result = extractNewsArticlePlainText(html);

            // Assert
            expect(result).toBe("");
        });
    });
});
