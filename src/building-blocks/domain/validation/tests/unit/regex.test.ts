import { describe, expect, it } from "vitest";

import { emailRegex } from "../../regex";

describe("emailRegex", () => {
    describe("success", () => {
        it("returns true for an address with a multi-label domain", () => {
            // Arrange
            const value = "first.last+tag@mail.example.bg";

            // Act
            const matches = emailRegex.test(value);

            // Assert
            expect(matches).toBe(true);
        });

        it("returns false for a domain without a dot", () => {
            // Arrange
            const value = "user@localhost";

            // Act
            const matches = emailRegex.test(value);

            // Assert
            expect(matches).toBe(false);
        });

        it("returns false for a domain with consecutive dots", () => {
            // Arrange
            const value = "user@example..bg";

            // Act
            const matches = emailRegex.test(value);

            // Assert
            expect(matches).toBe(false);
        });

        it("returns false for a domain with a trailing dot", () => {
            // Arrange
            const value = "user@example.bg.";

            // Act
            const matches = emailRegex.test(value);

            // Assert
            expect(matches).toBe(false);
        });

        it("returns false promptly for a long dot-filled domain that would backtrack", () => {
            // Arrange
            const value = `user@${"a.".repeat(100_000)}@`;

            // Act
            const matches = emailRegex.test(value);

            // Assert
            expect(matches).toBe(false);
        });
    });
});
