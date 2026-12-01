import { describe, expect, it } from "vitest";

import { extractReferencedNewsArticleDocumentIds } from "../../application/extract-referenced-news-article-document-ids";

describe("extractReferencedNewsArticleDocumentIds", () => {
    describe("success", () => {
        it("returns an empty array for content with no document references", () => {
            // Arrange
            const html = "<p>Hello <strong>world</strong></p>";

            // Act
            const result = extractReferencedNewsArticleDocumentIds(html);

            // Assert
            expect(result).toEqual([]);
        });

        it("extracts an image's document id from its src attribute", () => {
            // Arrange
            const documentId = "11111111-1111-1111-1111-111111111111";
            const html = `<img src="/news/documents/${documentId}" alt="A photo">`;

            // Act
            const result = extractReferencedNewsArticleDocumentIds(html);

            // Assert
            expect(result).toEqual([documentId]);
        });

        it("extracts a file attachment's document id from its data-document-id attribute", () => {
            // Arrange
            const documentId = "22222222-2222-2222-2222-222222222222";
            const html = `<nkr-file-attachment data-document-id="${documentId}" data-file-name="report.pdf"></nkr-file-attachment>`;

            // Act
            const result = extractReferencedNewsArticleDocumentIds(html);

            // Assert
            expect(result).toEqual([documentId]);
        });

        it("extracts every distinct document id and de-duplicates repeats", () => {
            // Arrange
            const imageId = "11111111-1111-1111-1111-111111111111";
            const fileId = "22222222-2222-2222-2222-222222222222";
            const html = `
                <p>Intro</p>
                <img src="/news/documents/${imageId}" alt="A">
                <nkr-file-attachment data-document-id="${fileId}"></nkr-file-attachment>
                <img src="/news/documents/${imageId}" alt="Same again">
            `;

            // Act
            const result = extractReferencedNewsArticleDocumentIds(html);

            // Assert
            expect(result).toHaveLength(2);
            expect(result).toEqual(expect.arrayContaining([imageId, fileId]));
        });

        it("ignores unrelated src and data attributes", () => {
            // Arrange
            const html =
                '<a href="/news/documents/not-a-uuid">link</a><div data-foo="bar"></div>';

            // Act
            const result = extractReferencedNewsArticleDocumentIds(html);

            // Assert
            expect(result).toEqual([]);
        });
    });
});
