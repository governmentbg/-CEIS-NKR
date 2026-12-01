import { describe, expect, it } from "vitest";

import { validateBulgarianEik } from "../../validate-bulgarian-eik";
import { validationKeywords } from "../../validation-keywords";

const path = ["complainantId"] as const;

// Every value below is a synthetic number computed from the published Bulstat
// weights, not a real company number.
const validEik = "131551230";
const validEikNeedingSecondPass = "100000086";
const validEikWithZeroChecksumAfterSecondPass = "100000550";

describe("validateBulgarianEik", () => {
    describe("success", () => {
        it("returns no issues for a valid company number", () => {
            // Arrange
            const value = validEik;

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("trims the value before validating it", () => {
            // Arrange
            const value = `  ${validEik}  `;

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("accepts a number whose first checksum pass yields ten and falls back to the second", () => {
            // Arrange
            const value = validEikNeedingSecondPass;

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("accepts a number whose second checksum pass also yields ten, making the digit zero", () => {
            // Arrange
            const value = validEikWithZeroChecksumAfterSecondPass;

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a missing optional value", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validateBulgarianEik({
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
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns an invalid-eik issue for a wrong checksum digit", () => {
            // Arrange
            const value = "131551231";

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEik },
            ]);
        });

        it("returns an invalid-eik issue for eight digits", () => {
            // Arrange
            const value = "13155123";

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEik },
            ]);
        });

        it("returns an invalid-eik issue for a thirteen-digit branch number", () => {
            // Arrange
            const value = "1315512300123";

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEik },
            ]);
        });

        it("returns an invalid-eik issue for non-numeric input", () => {
            // Arrange
            const value = "13155123O";

            // Act
            const issues = validateBulgarianEik({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEik },
            ]);
        });
    });
});
