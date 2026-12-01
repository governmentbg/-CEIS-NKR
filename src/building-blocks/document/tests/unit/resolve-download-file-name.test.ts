import { describe, expect, it } from "vitest";

import { buildContentDispositionHeader } from "../../application/build-content-disposition-header";
import { resolveDownloadFileName } from "../../application/resolve-download-file-name";

describe("resolveDownloadFileName", () => {
    describe("success", () => {
        it("round-trips a Cyrillic file name through the built content-disposition header", () => {
            // Arrange
            const fileName = "Решение № 5.pdf";
            const header = buildContentDispositionHeader(fileName);
            const url = new URL("https://storage.example.com/bucket/key");

            // Act
            const result = resolveDownloadFileName(url, header);

            // Assert
            expect(result).toBe(fileName);
        });

        it("returns the quoted file name when no encoded name is present", () => {
            // Arrange
            const header = 'attachment; filename="report.pdf"';
            const url = new URL("https://storage.example.com/bucket/key");

            // Act
            const result = resolveDownloadFileName(url, header);

            // Assert
            expect(result).toBe("report.pdf");
        });

        it("returns the unquoted file name when the value is a plain token", () => {
            // Arrange
            const header = "attachment; filename=report.pdf";
            const url = new URL("https://storage.example.com/bucket/key");

            // Act
            const result = resolveDownloadFileName(url, header);

            // Assert
            expect(result).toBe("report.pdf");
        });

        it("reads the presigned response-content-disposition query parameter when the header is missing", () => {
            // Arrange
            const fileName = "Договор за концесия.pdf";
            const url = new URL("https://storage.example.com/bucket/key");
            url.searchParams.set(
                "response-content-disposition",
                buildContentDispositionHeader(fileName),
            );

            // Act
            const result = resolveDownloadFileName(url, null);

            // Assert
            expect(result).toBe(fileName);
        });

        it("prefers the response header over the query parameter", () => {
            // Arrange
            const url = new URL("https://storage.example.com/bucket/key");
            url.searchParams.set(
                "response-content-disposition",
                'attachment; filename="from-query.pdf"',
            );

            // Act
            const result = resolveDownloadFileName(
                url,
                'attachment; filename="from-header.pdf"',
            );

            // Assert
            expect(result).toBe("from-header.pdf");
        });

        it("falls back to the quoted file name when the encoded name has malformed percent-encoding", () => {
            // Arrange
            const header =
                "attachment; filename=\"fallback.pdf\"; filename*=UTF-8''%E0%A4%A";
            const url = new URL("https://storage.example.com/bucket/key");

            // Act
            const result = resolveDownloadFileName(url, header);

            // Assert
            expect(result).toBe("fallback.pdf");
        });

        it("returns an empty string when the header carries no file name", () => {
            // Arrange
            const header = "attachment";
            const url = new URL("https://storage.example.com/bucket/key");

            // Act
            const result = resolveDownloadFileName(url, header);

            // Assert
            expect(result).toBe("");
        });

        it("returns an empty string when neither the header nor the URL names the file", () => {
            // Arrange
            const url = new URL("https://storage.example.com/bucket/key");

            // Act
            const result = resolveDownloadFileName(url, null);

            // Assert
            expect(result).toBe("");
        });
    });
});
