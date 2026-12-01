import { describe, expect, it } from "vitest";

import {
    cultureTypes,
    defaultCulture,
    isCultureType,
    toCultureType,
} from "../../culture-type";

describe("isCultureType", () => {
    describe("success", () => {
        it.each(cultureTypes)(
            "returns true for the supported culture %s",
            (culture) => {
                // Arrange
                const value: unknown = culture;

                // Act
                const result = isCultureType(value);

                // Assert
                expect(result).toBe(true);
            },
        );

        it("returns false for an unsupported culture", () => {
            // Arrange
            const value: unknown = "de";

            // Act
            const result = isCultureType(value);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for a non-string value", () => {
            // Arrange
            const value: unknown = 1;

            // Act
            const result = isCultureType(value);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("toCultureType", () => {
    describe("success", () => {
        it("returns the value when it is a supported culture", () => {
            // Arrange
            const value: unknown = "en";

            // Act
            const result = toCultureType(value);

            // Assert
            expect(result).toBe("en");
        });

        it("returns the default culture for an unsupported value", () => {
            // Arrange
            const value: unknown = "fr";

            // Act
            const result = toCultureType(value);

            // Assert
            expect(result).toBe(defaultCulture);
        });
    });
});
