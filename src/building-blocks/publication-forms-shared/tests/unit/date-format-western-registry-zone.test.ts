import { describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/application/format", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application/format")
    >()),
    registryTimeZone: "America/New_York",
}));

import {
    formatEformsDate,
    toEformsDateValue,
} from "../../application/providers/eforms/serialization/date-format";

describe("eForms date offsets for a registry zone west of UTC", () => {
    describe("success", () => {
        it("stamps a formatted instant with a negative offset", () => {
            // Arrange
            const instant = new Date("2024-05-01T12:00:00Z");

            // Act
            const result = formatEformsDate(instant);

            // Assert
            expect(result).toBe("2024-05-01-04:00");
        });

        it("appends a negative offset to a bare date", () => {
            // Arrange
            const winterDate = "2024-01-15";

            // Act
            const result = toEformsDateValue(winterDate);

            // Assert
            expect(result).toBe("2024-01-15-05:00");
        });
    });
});
