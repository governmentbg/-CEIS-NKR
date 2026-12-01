import { describe, expect, it } from "vitest";

import { parseLogLevel } from "../../log-level";

describe("parseLogLevel", () => {
    describe("success", () => {
        it("returns the level named by a padded, upper-case value", () => {
            // Arrange
            const value = "  WARN ";

            // Act
            const result = parseLogLevel(value);

            // Assert
            expect(result).toBe("warn");
        });

        it("returns the error level for an unknown value", () => {
            // Arrange
            const value = "verbose";

            // Act
            const result = parseLogLevel(value);

            // Assert
            expect(result).toBe("error");
        });
    });
});
