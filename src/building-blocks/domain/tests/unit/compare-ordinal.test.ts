import { describe, expect, it } from "vitest";

import { compareOrdinal } from "../../compare-ordinal";

describe("compareOrdinal", () => {
    describe("success", () => {
        it("returns -1 when the left value sorts first", () => {
            // Arrange
            const left = "alpha";
            const right = "beta";

            // Act
            const comparison = compareOrdinal(left, right);

            // Assert
            expect(comparison).toBe(-1);
        });

        it("returns 1 when the left value sorts last", () => {
            // Arrange
            const left = "beta";
            const right = "alpha";

            // Act
            const comparison = compareOrdinal(left, right);

            // Assert
            expect(comparison).toBe(1);
        });

        it("returns 0 for equal values", () => {
            // Arrange
            const value = "alpha";

            // Act
            const comparison = compareOrdinal(value, value);

            // Assert
            expect(comparison).toBe(0);
        });
    });
});
