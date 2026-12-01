import { describe, expect, it } from "vitest";

import { validateNumber } from "../../validate-number";
import { validationKeywords } from "../../validation-keywords";

const path = ["amount"] as const;
const min = 1;
const max = 10;

describe("validateNumber", () => {
    describe("success", () => {
        it("returns no issues for an integer within the range", () => {
            // Arrange
            const value = 5;

            // Act
            const issues = validateNumber({ path, value, min, max });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a missing optional value", () => {
            // Arrange
            const value = null;

            // Act
            const issues = validateNumber({
                path,
                value,
                min,
                max,
                isRequired: false,
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues for a decimal when integers are not enforced", () => {
            // Arrange
            const value = 5.5;

            // Act
            const issues = validateNumber({
                path,
                value,
                min,
                max,
                integer: false,
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns a required issue for a missing required value", () => {
            // Arrange
            const value = undefined;

            // Act
            const issues = validateNumber({ path, value, min, max });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.required },
            ]);
        });

        it("returns an invalid-number issue for a non-finite value", () => {
            // Arrange
            const value = Number.NaN;

            // Act
            const issues = validateNumber({ path, value, min, max });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidNumber },
            ]);
        });

        it("returns an invalid-number issue for a decimal when integers are enforced", () => {
            // Arrange
            const value = 5.5;

            // Act
            const issues = validateNumber({ path, value, min, max });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidNumber },
            ]);
        });

        it("returns a min-number issue for a value below the minimum", () => {
            // Arrange
            const value = min - 1;

            // Act
            const issues = validateNumber({ path, value, min, max });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.minNumber },
            ]);
        });

        it("returns a max-number issue for a value above the maximum", () => {
            // Arrange
            const value = max + 1;

            // Act
            const issues = validateNumber({ path, value, min, max });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.maxNumber },
            ]);
        });

        it("returns no issues for a decimal within the allowed decimal places", () => {
            // Arrange
            const value = 5.25;

            // Act
            const issues = validateNumber({
                path,
                value,
                min,
                max,
                integer: false,
                maxDecimalPlaces: 2,
            });

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns an invalid-number issue for a decimal exceeding the allowed decimal places", () => {
            // Arrange
            const value = 5.255;

            // Act
            const issues = validateNumber({
                path,
                value,
                min,
                max,
                integer: false,
                maxDecimalPlaces: 2,
            });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidNumber },
            ]);
        });

        it("returns an invalid-number issue for an exponent-notation decimal exceeding the allowed decimal places", () => {
            // Arrange
            const value = 1e-7;

            // Act
            const issues = validateNumber({
                path,
                value,
                min,
                max,
                integer: false,
                maxDecimalPlaces: 6,
            });

            // Assert
            expect(issues).toEqual([
                { path, messageKeyword: validationKeywords.invalidNumber },
            ]);
        });
    });
});
