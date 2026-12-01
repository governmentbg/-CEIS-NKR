import { describe, expect, it } from "vitest";

import {
    formatIsoCalendarDate,
    isCalendarDateInFuture,
    parseIsoCalendarDate,
    toCalendarDate,
} from "../../calendar-date";

describe("toCalendarDate", () => {
    describe("success", () => {
        it.each([
            [
                "Sofia midnight in summer time",
                "2026-10-04T21:00:00.000Z",
                "2026-10-05T00:00:00.000Z",
            ],
            [
                "Sofia midnight in winter time",
                "2026-12-14T22:00:00.000Z",
                "2026-12-15T00:00:00.000Z",
            ],
            [
                "UTC midnight of the same day",
                "2026-10-05T00:00:00.000Z",
                "2026-10-05T00:00:00.000Z",
            ],
            [
                "the last minute of the Sofia day",
                "2026-10-05T20:59:00.000Z",
                "2026-10-05T00:00:00.000Z",
            ],
        ])(
            "maps %s to UTC midnight of that Bulgarian day",
            (_, instant, expected) => {
                // Arrange
                const date = new Date(instant);

                // Act
                const result = toCalendarDate(date);

                // Assert
                expect(result).toEqual(new Date(expected));
            },
        );

        it("maps the first instant of the next Sofia day to the next day", () => {
            // Arrange
            const date = new Date("2026-10-05T21:00:00.000Z");

            // Act
            const result = toCalendarDate(date);

            // Assert
            expect(result).toEqual(new Date("2026-10-06T00:00:00.000Z"));
        });
    });
});

describe("formatIsoCalendarDate", () => {
    describe("success", () => {
        it("formats the Bulgarian day of a Sofia midnight", () => {
            // Arrange
            const sofiaMidnight = new Date("2026-10-04T21:00:00.000Z");

            // Act
            const result = formatIsoCalendarDate(sofiaMidnight);

            // Assert
            expect(result).toBe("2026-10-05");
        });
    });
});

describe("parseIsoCalendarDate", () => {
    describe("success", () => {
        it.each(["2026-10-05", "2026-10-05+03:00", "2026-10-05Z"])(
            "parses %s as UTC midnight of that day",
            (value) => {
                // Arrange & Act
                const result = parseIsoCalendarDate(value);

                // Assert
                expect(result).toEqual(new Date("2026-10-05T00:00:00.000Z"));
            },
        );

        it.each([
            "",
            "05.10.2026",
            "2026-02-30",
            "2026-10-05garbage",
            "2026-10-05T10:00:00",
            "2026-10-05+3",
        ])("returns null for %j", (value) => {
            // Arrange & Act
            const result = parseIsoCalendarDate(value);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("isCalendarDateInFuture", () => {
    describe("success", () => {
        it("returns false for today entered just after midnight in Sofia", () => {
            // Arrange
            const today = new Date("2026-10-05T00:00:00.000Z");
            const halfPastMidnightInSofia = new Date(
                "2026-10-04T21:30:00.000Z",
            );

            // Act
            const result = isCalendarDateInFuture(
                today,
                halfPastMidnightInSofia,
            );

            // Assert
            expect(result).toBe(false);
        });

        it("returns true for tomorrow late in the Sofia evening", () => {
            // Arrange
            const tomorrow = new Date("2026-10-06T00:00:00.000Z");
            const lateEveningInSofia = new Date("2026-10-05T20:30:00.000Z");

            // Act
            const result = isCalendarDateInFuture(tomorrow, lateEveningInSofia);

            // Assert
            expect(result).toBe(true);
        });
    });
});
