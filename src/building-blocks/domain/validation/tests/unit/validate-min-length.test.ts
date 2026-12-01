import { describe, expect, it } from "vitest";

import { validateMinLength } from "../../validate-min-length";
import { validationKeywords } from "../../validation-keywords";

const path = ["password"];
const minLength = 3;

describe("validateMinLength", () => {
    describe("success", () => {
        it("returns no issues for a trimmed value at the minimum length", () => {
            // Arrange
            const value = `  ${"x".repeat(minLength)}  `;

            // Act
            const issues = validateMinLength({ path, value, minLength });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a min-length issue when the trimmed value is below the minimum", () => {
            // Arrange
            const value = `  ${"x".repeat(minLength - 1)}  `;

            // Act
            const issues = validateMinLength({ path, value, minLength });

            // Assert
            expect(issues).toEqual([
                {
                    path,
                    messageKeyword: `${validationKeywords.minLength}|min:${minLength}`,
                },
            ]);
        });
    });
});
