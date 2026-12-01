import { describe, expect, it } from "vitest";

import {
    ConcessionSubjectType,
    isValidConcessionSubjectType,
} from "../../domain/concession-subject-type";

describe("isValidConcessionSubjectType", () => {
    describe("success", () => {
        it("returns true for a stored concession subject type", () => {
            // Arrange
            const storedSubjectType = ConcessionSubjectType.SeaBeach;

            // Act
            const isValid = isValidConcessionSubjectType(storedSubjectType);

            // Assert
            expect(isValid).toBe(true);
        });

        it("returns false for a value that is not a concession subject type", () => {
            // Arrange
            const unknownSubjectType = "SPACE_STATION";

            // Act
            const isValid = isValidConcessionSubjectType(unknownSubjectType);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});
