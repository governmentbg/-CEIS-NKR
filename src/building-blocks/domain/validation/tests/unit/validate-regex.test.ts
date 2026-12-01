import { describe, expect, it } from "vitest";

import { phoneRegex } from "../../regex";
import { validateRegex } from "../../validate-regex";
import { validationKeywords } from "../../validation-keywords";

const path = ["phone"] as const;
const messageKeyword = validationKeywords.invalidPhone;

describe("validateRegex", () => {
    describe("success", () => {
        it("returns no issues for a value matching the regex", () => {
            // Arrange
            const value = "+1 (555) 123-4567";

            // Act
            const issues = validateRegex({
                path,
                value,
                regex: phoneRegex,
                messageKeyword,
                isRequired: true,
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("trims the value before testing the regex", () => {
            // Arrange
            const value = "  5551234567  ";

            // Act
            const issues = validateRegex({
                path,
                value,
                regex: phoneRegex,
                messageKeyword,
                isRequired: true,
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a missing optional value", () => {
            // Arrange
            const value = "   ";

            // Act
            const issues = validateRegex({
                path,
                value,
                regex: phoneRegex,
                messageKeyword,
                isRequired: false,
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a required issue for a missing required value", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validateRegex({
                path,
                value,
                regex: phoneRegex,
                messageKeyword,
                isRequired: true,
            });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns the provided keyword issue for a non-matching value", () => {
            // Arrange
            const value = "abc";

            // Act
            const issues = validateRegex({
                path,
                value,
                regex: phoneRegex,
                messageKeyword,
                isRequired: true,
            });

            // Assert
            expect(issues).toEqual([{ path, messageKeyword }]);
        });
    });
});
