import { describe, expect, it } from "vitest";

import {
    formatIsoDateText,
    formatTimeText,
    normalizeTimeText,
} from "../../date-time-text";

describe("normalizeTimeText", () => {
    describe("success", () => {
        it("keeps a complete 24-hour time", () => {
            // Arrange
            const text = "17:30";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBe(text);
        });

        it("pads single-digit hour, minute and second parts", () => {
            // Arrange
            const text = "9:5:7";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBe("09:05:07");
        });

        it("completes a bare hour with zero minutes", () => {
            // Arrange
            const text = "14";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBe("14:00");
        });

        it("keeps non-zero seconds", () => {
            // Arrange
            const text = "17:30:45";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBe(text);
        });

        it("drops zero seconds", () => {
            // Arrange
            const text = "17:30:00";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBe("17:30");
        });

        it("returns null for an hour past 23", () => {
            // Arrange
            const text = "24:00";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for minutes past 59", () => {
            // Arrange
            const text = "12:60";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for text that is not a time", () => {
            // Arrange
            const text = "12:3a";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for empty text", () => {
            // Arrange
            const text = "";

            // Act
            const result = normalizeTimeText(text);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("formatTimeText", () => {
    describe("success", () => {
        it("strips a timezone offset from an app-stamped time", () => {
            // Arrange
            const stored = "12:00:00+02:00";

            // Act
            const result = formatTimeText(stored);

            // Assert
            expect(result).toBe("12:00");
        });

        it("normalizes a bare stored time", () => {
            // Arrange
            const stored = "17:30:45";

            // Act
            const result = formatTimeText(stored);

            // Assert
            expect(result).toBe(stored);
        });

        it("returns a value it cannot read as a time unchanged", () => {
            // Arrange
            const stored = "not-a-time";

            // Act
            const result = formatTimeText(stored);

            // Assert
            expect(result).toBe(stored);
        });
    });
});

describe("formatIsoDateText", () => {
    describe("success", () => {
        it("formats a bare ISO date as dd.MM.yyyy", () => {
            // Arrange
            const stored = "2026-08-18";

            // Act
            const result = formatIsoDateText(stored);

            // Assert
            expect(result).toBe("18.08.2026");
        });

        it("strips a timezone offset from an app-stamped date", () => {
            // Arrange
            const stored = "2020-04-14+01:00";

            // Act
            const result = formatIsoDateText(stored);

            // Assert
            expect(result).toBe("14.04.2020");
        });

        it("returns a value it cannot read as a date unchanged", () => {
            // Arrange
            const stored = "18.08.2026";

            // Act
            const result = formatIsoDateText(stored);

            // Assert
            expect(result).toBe(stored);
        });
    });
});
