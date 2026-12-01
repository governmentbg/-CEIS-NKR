import { describe, expect, it } from "vitest";

import { validateSha256Hash } from "../../validate-sha256-hash";
import { validationKeywords } from "../../validation-keywords";

const path = ["hash"] as const;
const validHash = `${"A".repeat(43)}=`;

describe("validateSha256Hash", () => {
    describe("success", () => {
        it("returns no issues for a valid base64 sha-256 hash", () => {
            // Arrange
            const value = validHash;

            // Act
            const issues = validateSha256Hash({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("trims the value before testing the pattern", () => {
            // Arrange
            const value = `  ${validHash}  `;

            // Act
            const issues = validateSha256Hash({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a missing optional value", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validateSha256Hash({
                path,
                value,
                isRequired: false,
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a required issue for a missing required value", () => {
            // Arrange
            const value = "";

            // Act
            const issues = validateSha256Hash({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns an invalid-hash issue for a malformed value", () => {
            // Arrange
            const value = "not-a-hash";

            // Act
            const issues = validateSha256Hash({ path, value });

            // Assert
            expect(issues).toEqual([
                {
                    path,
                    messageKeyword: validationKeywords.invalidSha256Hash,
                },
            ]);
        });
    });
});
