import { describe, expect, it } from "vitest";

import {
    isValidPublicationFormSubmissionStatus,
    PublicationFormSubmissionStatus,
} from "../../domain/publication-form-submission-status";

describe("isValidPublicationFormSubmissionStatus", () => {
    describe("success", () => {
        it("returns true for a known submission status", () => {
            // Arrange
            const value = PublicationFormSubmissionStatus.Published;

            // Act
            const isValid = isValidPublicationFormSubmissionStatus(value);

            // Assert
            expect(isValid).toBe(true);
        });

        it("returns false for a value that is not a submission status", () => {
            // Arrange
            const value = "archived";

            // Act
            const isValid = isValidPublicationFormSubmissionStatus(value);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});
