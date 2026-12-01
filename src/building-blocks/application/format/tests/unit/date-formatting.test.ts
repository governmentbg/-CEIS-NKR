import { describe, expect, it } from "vitest";

import {
    formatDate,
    formatDateTime,
    formatDateTimeWithSeconds,
} from "../../date-formatting";

const instant = new Date("2026-10-14T10:30:45Z");
const sofiaDate = "14.10.2026";
const sofiaDateTime = "14.10.2026 13:30";
const sofiaDateTimeWithSeconds = "14.10.2026 13:30:45";

describe("formatDate", () => {
    describe("success", () => {
        it("formats a Date as a Bulgarian calendar date", () => {
            // Arrange
            const value = instant;

            // Act
            const result = formatDate(value);

            // Assert
            expect(result).toBe(sofiaDate);
        });

        it("formats an ISO string as a Bulgarian calendar date", () => {
            // Arrange
            const value = instant.toISOString();

            // Act
            const result = formatDate(value);

            // Assert
            expect(result).toBe(sofiaDate);
        });

        it("formats an epoch timestamp as a Bulgarian calendar date", () => {
            // Arrange
            const value = instant.getTime();

            // Act
            const result = formatDate(value);

            // Assert
            expect(result).toBe(sofiaDate);
        });

        it("returns an empty string for a null value", () => {
            // Arrange
            const value = null;

            // Act
            const result = formatDate(value);

            // Assert
            expect(result).toBe("");
        });

        it("returns an empty string for an undefined value", () => {
            // Arrange
            const value = undefined;

            // Act
            const result = formatDate(value);

            // Assert
            expect(result).toBe("");
        });

        it("returns an empty string for a value that is not a date", () => {
            // Arrange
            const value = "not a date";

            // Act
            const result = formatDate(value);

            // Assert
            expect(result).toBe("");
        });
    });
});

describe("formatDateTime", () => {
    describe("success", () => {
        it("formats a Date as a Bulgarian date and time without seconds", () => {
            // Arrange
            const value = instant;

            // Act
            const result = formatDateTime(value);

            // Assert
            expect(result).toBe(sofiaDateTime);
        });

        it("returns an empty string for a null value", () => {
            // Arrange
            const value = null;

            // Act
            const result = formatDateTime(value);

            // Assert
            expect(result).toBe("");
        });
    });
});

describe("formatDateTimeWithSeconds", () => {
    describe("success", () => {
        it("formats a Date as a Bulgarian date and time with seconds", () => {
            // Arrange
            const value = instant;

            // Act
            const result = formatDateTimeWithSeconds(value);

            // Assert
            expect(result).toBe(sofiaDateTimeWithSeconds);
        });

        it("returns an empty string for a null value", () => {
            // Arrange
            const value = null;

            // Act
            const result = formatDateTimeWithSeconds(value);

            // Assert
            expect(result).toBe("");
        });
    });
});
