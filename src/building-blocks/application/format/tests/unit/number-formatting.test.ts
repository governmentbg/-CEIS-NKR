import { describe, expect, it } from "vitest";

import {
    formatAmount,
    formatCoordinate,
    formatDecimal,
    parseDecimalInput,
} from "../../number-formatting";

describe("formatDecimal", () => {
    describe("success", () => {
        it("formats a decimal with a comma for the bg locale", () => {
            // Arrange
            const value = 1234.56;

            // Act
            const result = formatDecimal(value, "bg");

            // Assert
            expect(result).toBe("1234,56");
        });

        it("formats a decimal with a dot for the en locale", () => {
            // Arrange
            const value = 1234.56;

            // Act
            const result = formatDecimal(value, "en");

            // Assert
            expect(result).toBe("1234.56");
        });

        it("applies the requested fraction digit options", () => {
            // Arrange
            const value = 5;

            // Act
            const result = formatDecimal(value, "bg", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            });

            // Assert
            expect(result).toBe("5,00");
        });

        it("returns an empty string for a null value", () => {
            // Arrange
            const value = null;

            // Act
            const result = formatDecimal(value, "bg");

            // Assert
            expect(result).toBe("");
        });

        it("does not truncate a value with more than 3 fraction digits", () => {
            // Arrange
            const value = 42.123456;

            // Act
            const result = formatDecimal(value, "en");

            // Assert
            expect(result).toBe("42.123456");
        });

        it("does not group by thousands by default", () => {
            // Arrange
            const value = 1_250_000.5;

            // Act
            const result = formatDecimal(value, "en");

            // Assert
            expect(result).toBe("1250000.5");
        });

        it("groups by thousands when requested", () => {
            // Arrange
            const value = 1_250_000.5;

            // Act
            const result = formatDecimal(value, "en", { useGrouping: true });

            // Assert
            expect(result).toBe("1,250,000.5");
        });

        it("groups by thousands with locale specific separator when requested", () => {
            // Arrange
            const value = 1_250_000.5;

            // Act
            const result = formatDecimal(value, "bg", { useGrouping: true });

            // Assert
            expect(result).toBe("1\u00A0250\u00A0000,5");
        });
    });
});

describe("parseDecimalInput", () => {
    describe("success", () => {
        it("parses a comma-decimal value", () => {
            // Arrange
            const raw = "1234,56";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(1234.56);
        });

        it("parses a dot-decimal value", () => {
            // Arrange
            const raw = "1234.56";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(1234.56);
        });

        it("trims surrounding whitespace", () => {
            // Arrange
            const raw = "  42  ";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(42);
        });

        it("parses a space-grouped comma-decimal value", () => {
            // Arrange
            const raw = "4 947 771,50";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(4947771.5);
        });

        it("parses a value grouped with no-break spaces", () => {
            // Arrange
            const raw = "4 947 771,50";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(4947771.5);
        });

        it("returns null for an empty string", () => {
            // Arrange
            const raw = "";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for whitespace-only text", () => {
            // Arrange
            const raw = "   ";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for text that is not a number", () => {
            // Arrange
            const raw = "abc";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a pasted, thousands-grouped value", () => {
            // Arrange
            const raw = "1,250,000.50";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a hexadecimal literal", () => {
            // Arrange
            const raw = "0x10";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for exponential notation", () => {
            // Arrange
            const raw = "1e3";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for the Infinity literal", () => {
            // Arrange
            const raw = "Infinity";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("parses a value with a leading decimal separator", () => {
            // Arrange
            const raw = ".5";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(0.5);
        });

        it("parses a value with a trailing decimal separator", () => {
            // Arrange
            const raw = "5.";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(5);
        });

        it("returns null for a value that would round to a different number as a double", () => {
            // Arrange
            const raw = "9007199254740993.01";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a digit string too large to represent as a finite number", () => {
            // Arrange
            const raw = "1".padEnd(400, "0");

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBeNull();
        });

        it("parses a value whose trailing zero changes scale but not value", () => {
            // Arrange
            const raw = "12.50";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(12.5);
        });

        it("parses a negative comma-decimal value", () => {
            // Arrange
            const raw = "-1,5";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(-1.5);
        });

        it("parses an integer large enough to be reported back in exponential notation", () => {
            // Arrange
            const raw = "1000000000000000000000";

            // Act
            const result = parseDecimalInput(raw);

            // Assert
            expect(result).toBe(1e21);
        });
    });
});

describe("formatCoordinate", () => {
    describe("success", () => {
        it("rounds away a seventh fraction digit before formatting", () => {
            // Arrange
            const value = 42.1234561;

            // Act
            const result = formatCoordinate(value, "bg");

            // Assert
            expect(result).toBe("42,123456");
        });
    });
});

describe("formatAmount", () => {
    describe("success", () => {
        it("formats a whole amount without decimals and with grouping", () => {
            // Arrange
            const value = 250_000;

            // Act
            const result = formatAmount(value, "bg");

            // Assert
            expect(result).toBe("250 000");
        });

        it("formats a fractional amount with exactly two decimals", () => {
            // Arrange
            const value = 1_234_567.5;

            // Act
            const result = formatAmount(value, "bg");

            // Assert
            expect(result).toBe("1 234 567,50");
        });

        it("formats a fractional amount with the en separators", () => {
            // Arrange
            const value = 511_291.88;

            // Act
            const result = formatAmount(value, "en");

            // Assert
            expect(result).toBe("511,291.88");
        });
    });
});
