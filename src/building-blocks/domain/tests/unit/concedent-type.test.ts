import { describe, expect, it } from "vitest";

import { ConcedentType, isValidConcedentType } from "../../concedent-type";

describe("isValidConcedentType", () => {
    describe("success", () => {
        it("returns true for the state concedent type", () => {
            // Arrange
            const value = ConcedentType.State;

            // Act
            const result = isValidConcedentType(value);

            // Assert
            expect(result).toBe(true);
        });

        it("returns true for the municipal concedent type", () => {
            // Arrange
            const value = ConcedentType.Municipal;

            // Act
            const result = isValidConcedentType(value);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for an unknown concedent type", () => {
            // Arrange
            const value = "private";

            // Act
            const result = isValidConcedentType(value);

            // Assert
            expect(result).toBe(false);
        });
    });
});
