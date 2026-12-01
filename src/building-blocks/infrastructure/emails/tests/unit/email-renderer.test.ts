import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { renderEmailTemplate } from "../../email-renderer";

describe("renderEmailTemplate", () => {
    describe("success", () => {
        it("renders the template to compact html and plain text by default", async () => {
            // Arrange
            const template = createElement("p", null, "Hello registry");

            // Act
            const result = await renderEmailTemplate({ template });

            // Assert
            expect(result.html).toContain("<p>Hello registry</p>");
            expect(result.text).toBe("Hello registry");
        });

        it("renders indented html when pretty printing is requested", async () => {
            // Arrange
            const template = createElement(
                "div",
                null,
                createElement("p", null, "Hello registry"),
            );

            const { html: compactHtml } = await renderEmailTemplate({
                template,
            });

            // Act
            const result = await renderEmailTemplate({
                prettyHtml: true,
                template,
            });

            // Assert
            expect(result.html).not.toBe(compactHtml);
            expect(result.text).toContain("Hello registry");
        });
    });
});
