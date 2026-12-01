import { describe, expect, it } from "vitest";

import { validateRequiredText } from "../../validate-required-text";
import { validationKeywords } from "../../validation-keywords";

const path = ["title"] as const;
const maxLength = 5;

describe("validateRequiredText", () => {
    describe("success", () => {
        it("returns no issues for a trimmed value within the maximum length", () => {
            // Arrange
            const value = `  ${"x".repeat(maxLength)}  `;

            // Act
            const issues = validateRequiredText({ path, value, maxLength });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a required issue for a whitespace-only value", () => {
            // Arrange
            const value = "   ";

            // Act
            const issues = validateRequiredText({ path, value, maxLength });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns a required issue for a null value", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validateRequiredText({ path, value, maxLength });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns a max-length issue when the trimmed value exceeds the maximum", () => {
            // Arrange
            const value = "x".repeat(maxLength + 1);

            // Act
            const issues = validateRequiredText({ path, value, maxLength });

            // Assert
            expect(issues).toEqual([
                {
                    path,
                    messageKeyword: `${validationKeywords.maxLength}|max:${maxLength}`,
                },
            ]);
        });
    });
});
