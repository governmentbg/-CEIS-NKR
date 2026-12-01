import { describe, expect, it } from "vitest";

import { registerSchema } from "../../application/register.validation";

const validInput = {
    email: "citizen@example.test",
    password: "correct-horse-battery",
    uniqueIdentificationNumber: "1234567890",
};

describe("registerSchema", () => {
    describe("success", () => {
        it("accepts a ten-digit identification number with surrounding spaces", () => {
            // Arrange
            const padded = `  ${validInput.uniqueIdentificationNumber}  `;
            const input = { ...validInput, uniqueIdentificationNumber: padded };

            // Act
            const parsed = registerSchema.safeParse(input);

            // Assert
            expect(parsed.success).toBe(true);
            expect(
                parsed.success && parsed.data.uniqueIdentificationNumber,
            ).toBe(validInput.uniqueIdentificationNumber);
        });
    });

    describe("failure", () => {
        it("rejects an identification number that is not text", () => {
            // Arrange
            const input = {
                ...validInput,
                uniqueIdentificationNumber: 1234567890,
            };

            // Act
            const parsed = registerSchema.safeParse(input);

            // Assert
            expect(parsed.success).toBe(false);
        });

        it("rejects an identification number that is not ten digits", () => {
            // Arrange
            const input = {
                ...validInput,
                uniqueIdentificationNumber: "12345",
            };

            // Act
            const parsed = registerSchema.safeParse(input);

            // Assert
            expect(parsed.success).toBe(false);
        });
    });
});
