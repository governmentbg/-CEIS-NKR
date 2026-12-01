import { describe, expect, it } from "vitest";

import {
    ConcessionStatus,
    isValidConcessionStatus,
} from "../../domain/concession-status";

describe("isValidConcessionStatus", () => {
    describe("success", () => {
        it("returns true for a stored concession status", () => {
            // Arrange
            const storedStatus = ConcessionStatus.PendingPublication;

            // Act
            const isValid = isValidConcessionStatus(storedStatus);

            // Assert
            expect(isValid).toBe(true);
        });

        it("returns false for a value that is not a concession status", () => {
            // Arrange
            const unknownStatus = "ARCHIVED";

            // Act
            const isValid = isValidConcessionStatus(unknownStatus);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});
