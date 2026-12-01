import { describe, expect, it } from "vitest";

import { validateUuId } from "../../validate-uuid";
import { validationKeywords } from "../../validation-keywords";

const path = ["id"] as const;
const validUuid = "0190b6e5-7c2a-7b3e-9c4d-1a2b3c4d5e6f";

describe("validateUuId", () => {
    describe("success", () => {
        it("returns no issues for a valid uuid", () => {
            // Arrange
            const value = validUuid;

            // Act
            const issues = validateUuId({ path, value, isRequired: true });

            // Assert
            expect(issues).toEqual([]);
        });

        it("trims the value before testing the pattern", () => {
            // Arrange
            const value = `  ${validUuid}  `;

            // Act
            const issues = validateUuId({ path, value, isRequired: true });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a missing optional value", () => {
            // Arrange
            const value = undefined;

            // Act
            const issues = validateUuId({ path, value, isRequired: false });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a required issue for a missing required value", () => {
            // Arrange
            const value = "   ";

            // Act
            const issues = validateUuId({ path, value, isRequired: true });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns an invalid-uuid issue for a malformed value", () => {
            // Arrange
            const value = "not-a-uuid";

            // Act
            const issues = validateUuId({ path, value, isRequired: true });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidUuid },
            ]);
        });
    });
});
