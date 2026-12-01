import { describe, expect, it } from "vitest";

import { validateMaxLength } from "../../validate-max-length";
import { validationKeywords } from "../../validation-keywords";

const path = ["name"] as const;
const maxLength = 5;

describe("validateMaxLength", () => {
    describe("success", () => {
        it("returns no issues for a null value", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validateMaxLength({ path, value, maxLength });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for an undefined value", () => {
            // Arrange
            const value = undefined;

            // Act
            const issues = validateMaxLength({ path, value, maxLength });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a trimmed value at the maximum length", () => {
            // Arrange
            const value = `  ${"x".repeat(maxLength)}  `;

            // Act
            const issues = validateMaxLength({ path, value, maxLength });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a max-length issue when the trimmed value exceeds the maximum", () => {
            // Arrange
            const value = "x".repeat(maxLength + 1);

            // Act
            const issues = validateMaxLength({ path, value, maxLength });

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
