import { describe, expect, it } from "vitest";

import { validatePresence } from "../../validate-presence";
import { validationKeywords } from "../../validation-keywords";

const path = ["field"] as const;
const requiredIssue = [
    { path, messageKeyword: validationKeywords.required },
] as const;

describe("validatePresence", () => {
    describe("success", () => {
        it("returns no issues for a non-empty string", () => {
            // Arrange
            const value = "marina";

            // Act
            const issues = validatePresence({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a non-empty array", () => {
            // Arrange
            const value = ["item"];

            // Act
            const issues = validatePresence({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for the number zero", () => {
            // Arrange
            const value = 0;

            // Act
            const issues = validatePresence({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a required issue for null", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validatePresence({ path, value });

            // Assert
            expect(issues).toEqual(requiredIssue);
        });

        it("returns a required issue for undefined", () => {
            // Arrange
            const value = undefined;

            // Act
            const issues = validatePresence({ path, value });

            // Assert
            expect(issues).toEqual(requiredIssue);
        });

        it("returns a required issue for a whitespace-only string", () => {
            // Arrange
            const value = "   ";

            // Act
            const issues = validatePresence({ path, value });

            // Assert
            expect(issues).toEqual(requiredIssue);
        });

        it("returns a required issue for an empty array", () => {
            // Arrange
            const value: unknown[] = [];

            // Act
            const issues = validatePresence({ path, value });

            // Assert
            expect(issues).toEqual(requiredIssue);
        });
    });
});
