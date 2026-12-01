import { describe, expect, it } from "vitest";

import { validateBulgarianEgn } from "../../validate-bulgarian-egn";
import { validationKeywords } from "../../validation-keywords";

const path = ["complainantId"] as const;

// Every value below is a synthetic number computed from the published mod-11
// weights, not a real personal number.
const validEgn = "8006151230";
const validEgnBornIn2000s = "0543121235";
const validEgnBornIn1800s = "8524111231";
const validEgnWithRemainderTen = "8006151020";

describe("validateBulgarianEgn", () => {
    describe("success", () => {
        it("returns no issues for a valid personal number", () => {
            // Arrange
            const value = validEgn;

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("trims the value before validating it", () => {
            // Arrange
            const value = `  ${validEgn}  `;

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("accepts a birth date in the 2000s, encoded as month + 40", () => {
            // Arrange
            const value = validEgnBornIn2000s;

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("accepts a birth date in the 1800s, encoded as month + 20", () => {
            // Arrange
            const value = validEgnBornIn1800s;

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("accepts a checksum digit of 0 when the weighted sum leaves a remainder of 10", () => {
            // Arrange
            const value = validEgnWithRemainderTen;

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a missing optional value", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validateBulgarianEgn({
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
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns an invalid-egn issue for a wrong checksum digit", () => {
            // Arrange
            const value = "8006151231";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });

        it("returns an invalid-egn issue for nine digits", () => {
            // Arrange
            const value = "800615123";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });

        it("returns an invalid-egn issue for eleven digits", () => {
            // Arrange
            const value = "80061512300";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });

        it("returns an invalid-egn issue for non-numeric input", () => {
            // Arrange
            const value = "80061512ЗО";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });

        it("returns an invalid-egn issue for a checksum-valid non-existent day", () => {
            // Arrange — 30 February 1999.
            const value = "9902301234";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });

        it("returns an invalid-egn issue for a checksum-valid month field of exactly 20", () => {
            // Arrange — 20 is the 1800s offset itself, not a month.
            const value = "9920012345";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });

        it("returns an invalid-egn issue for a checksum-valid month field of exactly 40", () => {
            // Arrange — 40 is the 2000s offset itself, not month 20 of the 1800s.
            const value = "9940012340";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });

        it("returns an invalid-egn issue for a checksum-valid month out of range", () => {
            // Arrange — month 13 is neither a plain month nor a century-offset one.
            const value = "8013150011";

            // Act
            const issues = validateBulgarianEgn({ path, value });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidEgn },
            ]);
        });
    });
});
