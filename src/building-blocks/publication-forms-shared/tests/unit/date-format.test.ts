import { describe, expect, it } from "vitest";

import {
    formatEformsDate,
    formatEformsTime,
    toEformsDateValue,
    toEformsTimeValue,
} from "../../application/providers/eforms/serialization/date-format";

// Every offset these helpers append is the registry zone's (Europe/Sofia), never
// the runtime's, so the expected values are asserted exactly and hold whatever
// zone the suite runs in.
describe("toEformsDateValue", () => {
    describe("success", () => {
        it("appends the registry summer-time offset to a bare date", () => {
            // Arrange
            const summerDate = "2024-05-01";

            // Act
            const result = toEformsDateValue(summerDate);

            // Assert
            expect(result).toBe("2024-05-01+03:00");
        });

        it("appends the registry winter-time offset to a bare date", () => {
            // Arrange
            const winterDate = "2024-01-15";

            // Act
            const result = toEformsDateValue(winterDate);

            // Assert
            expect(result).toBe("2024-01-15+02:00");
        });

        it("returns a value that already carries an offset unchanged", () => {
            // Arrange
            const zonedDate = "2024-05-01+05:30";

            // Act
            const result = toEformsDateValue(zonedDate);

            // Assert
            expect(result).toBe(zonedDate);
        });

        it("returns a value with a UTC 'Z' zone unchanged", () => {
            // Arrange
            const utcDate = "2024-05-01Z";

            // Act
            const result = toEformsDateValue(utcDate);

            // Assert
            expect(result).toBe(utcDate);
        });

        it("returns an unparseable value unchanged", () => {
            // Arrange
            const notADate = "not-a-date";

            // Act
            const result = toEformsDateValue(notADate);

            // Assert
            expect(result).toBe(notADate);
        });
    });
});

// Unlike the helpers above, a time carries the registry zone (Europe/Sofia)
// rather than the runtime's, so these offsets are asserted exactly and stay
// stable whatever zone the suite runs in.
describe("toEformsTimeValue", () => {
    describe("success", () => {
        it("appends the registry summer-time offset to a bare time", () => {
            // Arrange
            const bareTime = "12:12:12";
            const summerDay = new Date("2026-07-27T00:00:00Z");

            // Act
            const result = toEformsTimeValue(bareTime, summerDay);

            // Assert
            expect(result).toBe("12:12:12+03:00");
        });

        it("appends the registry winter-time offset to a bare time", () => {
            // Arrange
            const bareTime = "12:12:12";
            const winterDay = new Date("2026-01-15T00:00:00Z");

            // Act
            const result = toEformsTimeValue(bareTime, winterDay);

            // Assert
            expect(result).toBe("12:12:12+02:00");
        });

        it("offsets by the referenced day rather than the current one across a DST boundary", () => {
            // Arrange
            const deadlineTime = "17:00:00";
            const summerDeadlineDay = new Date("2026-05-01T00:00:00Z");

            // Act
            const result = toEformsTimeValue(deadlineTime, summerDeadlineDay);

            // Assert
            expect(result).toBe("17:00:00+03:00");
        });

        it("pads a time given without seconds", () => {
            // Arrange
            const timeWithoutSeconds = "09:05";
            const summerDay = new Date("2026-07-27T00:00:00Z");

            // Act
            const result = toEformsTimeValue(timeWithoutSeconds, summerDay);

            // Assert
            expect(result).toBe("09:05:00+03:00");
        });

        it("returns a value that already carries an offset unchanged", () => {
            // Arrange
            const zonedTime = "12:12:12+05:30";

            // Act
            const result = toEformsTimeValue(zonedTime);

            // Assert
            expect(result).toBe(zonedTime);
        });

        it("returns a value with a UTC 'Z' zone unchanged", () => {
            // Arrange
            const utcTime = "12:12:12Z";

            // Act
            const result = toEformsTimeValue(utcTime);

            // Assert
            expect(result).toBe(utcTime);
        });

        it("returns an unparseable value unchanged", () => {
            // Arrange
            const notATime = "not-a-time";

            // Act
            const result = toEformsTimeValue(notATime);

            // Assert
            expect(result).toBe(notATime);
        });

        it("returns an out-of-range hour unchanged", () => {
            // Arrange
            const outOfRangeHour = "24:00:00";

            // Act
            const result = toEformsTimeValue(outOfRangeHour);

            // Assert
            expect(result).toBe(outOfRangeHour);
        });
    });
});

// The notice-header stamp is the registry wall clock, so these assert exact
// values from fixed UTC instants and hold whatever zone the suite runs in.
describe("formatEformsDate", () => {
    describe("success", () => {
        it("formats a date as zero-padded YYYY-MM-DD with the registry offset", () => {
            // Arrange
            const instant = new Date("2024-05-01T09:05:03Z");

            // Act
            const result = formatEformsDate(instant);

            // Assert
            expect(result).toBe("2024-05-01+03:00");
        });

        it("dates an instant by the registry day rather than the UTC day", () => {
            // Arrange
            const justAfterMidnightInSofia = new Date("2024-04-30T22:30:00Z");

            // Act
            const result = formatEformsDate(justAfterMidnightInSofia);

            // Assert
            expect(result).toBe("2024-05-01+03:00");
        });
    });
});

describe("formatEformsTime", () => {
    describe("success", () => {
        it("formats a time as zero-padded HH:MM:SS with the registry offset", () => {
            // Arrange
            const instant = new Date("2024-05-01T06:05:03Z");

            // Act
            const result = formatEformsTime(instant);

            // Assert
            expect(result).toBe("09:05:03+03:00");
        });

        it("uses the registry winter offset outside daylight saving time", () => {
            // Arrange
            const winterInstant = new Date("2024-01-15T06:05:03Z");

            // Act
            const result = formatEformsTime(winterInstant);

            // Assert
            expect(result).toBe("08:05:03+02:00");
        });
    });
});
