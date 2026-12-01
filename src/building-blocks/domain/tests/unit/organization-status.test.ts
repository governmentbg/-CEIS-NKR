import { describe, expect, it } from "vitest";

import {
    isValidOrganizationStatus,
    organizationStatus,
} from "../../organization-status";

describe("isValidOrganizationStatus", () => {
    describe("success", () => {
        it("returns true for every defined organization status", () => {
            // Arrange
            const statuses = Object.values(organizationStatus);

            // Act
            const results = statuses.map(isValidOrganizationStatus);

            // Assert
            expect(results).toEqual([true, true]);
        });

        it("returns false for a value that is not an organization status", () => {
            // Arrange
            const value = "archived";

            // Act
            const result = isValidOrganizationStatus(value);

            // Assert
            expect(result).toBe(false);
        });
    });
});
