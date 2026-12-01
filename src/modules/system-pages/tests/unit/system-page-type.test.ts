import { describe, expect, it } from "vitest";

import {
    isValidSystemPageType,
    systemPageTypes,
} from "../../domain/system-page-type";

describe("isValidSystemPageType", () => {
    describe("success", () => {
        it.each(systemPageTypes)("returns true for %s", (systemPageType) => {
            // Arrange
            const value: string = systemPageType;

            // Act
            const result = isValidSystemPageType(value);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a public route segment that is not an enum value", () => {
            // Arrange
            const routeSegment = "accessibility";

            // Act
            const result = isValidSystemPageType(routeSegment);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for an empty string", () => {
            // Arrange
            const value = "";

            // Act
            const result = isValidSystemPageType(value);

            // Assert
            expect(result).toBe(false);
        });
    });
});
