import { describe, expect, it } from "vitest";

import { ConcessionLaw, isValidConcessionLaw } from "../../concession-law";

describe("isValidConcessionLaw", () => {
    describe("success", () => {
        it("returns true for a known concession law", () => {
            // Arrange
            const value = ConcessionLaw.Zk;

            // Act
            const isValid = isValidConcessionLaw(value);

            // Assert
            expect(isValid).toBe(true);
        });

        it("returns false for an unknown concession law", () => {
            // Arrange
            const value = "UNKNOWN_LAW";

            // Act
            const isValid = isValidConcessionLaw(value);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});
