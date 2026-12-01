import { describe, expect, it } from "vitest";

import { sanitizeContentPageHtml } from "../../application/sanitize-content-page-html";

describe("sanitizeContentPageHtml", () => {
    describe("success", () => {
        it("keeps allowed formatting tags", () => {
            // Arrange
            const html =
                "<p><strong>bold</strong> <em>italic</em> <u>underline</u> <s>strike</s></p>";

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("keeps lists, blockquote, code block, and horizontal rule", () => {
            // Arrange
            const html =
                "<ul><li>one</li></ul><ol><li>two</li></ol><blockquote>quoted</blockquote><pre><code>code</code></pre><hr>";

            // Act
            const result = sanitizeContentPageHtml(html);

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
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain("color:#ff0000");
            expect(result).toContain("font-family:Arial");
            expect(result).toContain("font-size:18px");
        });

        it("strips background-color style from a span", () => {
            // Arrange
            const html =
                '<p><span style="color: #ff0000; background-color: #00ff00;">styled</span></p>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain("color:#ff0000");
            expect(result).not.toContain("background-color");
        });

        it("keeps text-align style on paragraphs and headings", () => {
            // Arrange
            const html =
                '<p style="text-align: center;">centered</p><h2 style="text-align: right;">heading</h2>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain('style="text-align:center"');
            expect(result).toContain('style="text-align:right"');
        });

        it("keeps mark background-color, color:inherit, and data-color for highlight", () => {
            // Arrange
            const html =
                '<mark data-color="#ffff00" style="background-color: #ffff00; color: inherit;">highlighted</mark>';

            // Act
            const result = sanitizeContentPageHtml(html);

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
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain('<th colspan="2">Header</th>');
            expect(result).toContain('<td rowspan="2">A</td>');
        });

        it("keeps background-color inline style on table cells and headers", () => {
            // Arrange
            const html =
                '<table><thead><tr><th style="background-color: #cccccc;">Header</th></tr></thead><tbody><tr><td style="background-color: #eeeeee;">A</td></tr></tbody></table>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain(
                '<th style="background-color:#cccccc">Header</th>',
            );
            expect(result).toContain(
                '<td style="background-color:#eeeeee">A</td>',
            );
        });

        it("keeps an image with an allowed src, alt, width, and height", () => {
            // Arrange
            const src =
                "/public-content/documents/11111111-1111-1111-1111-111111111111";
            const html = `<img src="${src}" alt="A photo" width="200" height="100">`;

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe(
                `<img src="${src}" alt="A photo" width="200" height="100" />`,
            );
        });

        it("keeps a link with an allowed scheme, target, and rel", () => {
            // Arrange
            const html =
                '<a href="https://example.com" target="_blank" rel="noopener">link</a>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("keeps the custom file-attachment tag and its data attributes", () => {
            // Arrange
            const html =
                '<nkr-file-attachment data-document-id="11111111-1111-1111-1111-111111111111" data-file-name="report.pdf" data-content-type="application/pdf" data-size="1024"></nkr-file-attachment>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe(html);
        });

        it("strips script tags and their content", () => {
            // Arrange
            const html = "<p>safe</p><script>alert('xss')</script>";

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("<p>safe</p>");
        });

        it("strips event handler attributes", () => {
            // Arrange
            const html = "<p onclick=\"alert('xss')\">click me</p>";

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("<p>click me</p>");
        });

        it("strips disallowed tags such as object, embed, and style", () => {
            // Arrange
            const html =
                '<p>safe</p><object data="x"></object><embed src="x"><style>body{color:red}</style>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("<p>safe</p>");
        });

        it("strips a plain iframe pointing at an arbitrary URL", () => {
            // Arrange
            const html =
                '<p>safe</p><iframe src="https://example.com"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("<p>safe</p>");
        });

        it("keeps an iframe with a valid YouTube video id, rebuilding src from it", () => {
            // Arrange
            const html =
                '<iframe data-nkr-embed-provider="youtube" data-nkr-embed-id="dQw4w9WgXcQ" width="560" height="315"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain(
                'src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"',
            );
            expect(result).toContain('data-nkr-embed-provider="youtube"');
            expect(result).toContain('data-nkr-embed-id="dQw4w9WgXcQ"');
        });

        it("strips an iframe with an unrecognized embed provider", () => {
            // Arrange
            const html =
                '<iframe data-nkr-embed-provider="vimeo" data-nkr-embed-id="123456789"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("");
        });

        it("strips an iframe with an internal page embed target", () => {
            // Arrange
            const html =
                '<iframe data-nkr-embed-target="concessions"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("");
        });

        it("strips an iframe with an invalid YouTube video id", () => {
            // Arrange
            const html =
                '<iframe data-nkr-embed-provider="youtube" data-nkr-embed-id="not-a-valid-id!!"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("");
        });

        it("ignores a spoofed src on a YouTube embed and rebuilds it from the trusted video id", () => {
            // Arrange
            const html =
                '<iframe data-nkr-embed-provider="youtube" data-nkr-embed-id="dQw4w9WgXcQ" src="https://evil.com/phishing"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain(
                'src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"',
            );
            expect(result).not.toContain("evil.com");
        });

        it("ignores a spoofed sandbox, allow, and referrerpolicy on a YouTube embed and rebuilds them from the trusted provider config", () => {
            // Arrange
            const html =
                '<iframe data-nkr-embed-provider="youtube" data-nkr-embed-id="dQw4w9WgXcQ" sandbox="allow-scripts allow-same-origin allow-top-navigation allow-forms" allow="camera; microphone; geolocation" referrerpolicy="unsafe-url"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain(
                'sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"',
            );
            expect(result).toContain(
                'referrerpolicy="strict-origin-when-cross-origin"',
            );
            expect(result).not.toContain("allow-top-navigation");
            expect(result).not.toContain("camera");
            expect(result).not.toContain("microphone");
            expect(result).not.toContain("geolocation");
            expect(result).not.toContain("unsafe-url");
        });

        it("strips disallowed attributes such as onload and srcdoc from an otherwise-allowed iframe", () => {
            // Arrange
            const html =
                '<iframe data-nkr-embed-provider="youtube" data-nkr-embed-id="dQw4w9WgXcQ" onload="alert(1)" srcdoc="<script>alert(1)</script>"></iframe>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain(
                'src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"',
            );
            expect(result).not.toContain("onload");
            expect(result).not.toContain("srcdoc");
        });

        it("strips a javascript: URL from a link href", () => {
            // Arrange
            const html = "<a href=\"javascript:alert('xss')\">click</a>";

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toBe("<a>click</a>");
        });

        it("strips a javascript: URL from an image src", () => {
            // Arrange
            const html = "<img src=\"javascript:alert('xss')\">";

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).not.toContain("javascript:");
        });

        it("strips a disallowed inline style property while keeping an allowed one on the same element", () => {
            // Arrange
            const html =
                '<p style="text-align: center; position: fixed;">content</p>';

            // Act
            const result = sanitizeContentPageHtml(html);

            // Assert
            expect(result).toContain("text-align:center");
            expect(result).not.toContain("position");
        });
    });
});
