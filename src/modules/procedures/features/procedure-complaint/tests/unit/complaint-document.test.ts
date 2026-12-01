import { describe, expect, it } from "vitest";

import {
    complaintAllowedContentTypes,
    isComplaintAllowedContentType,
} from "../../domain/complaint-document";

describe("isComplaintAllowedContentType", () => {
    describe("success", () => {
        it("accepts a PDF upload", () => {
            // Arrange
            const contentType = complaintAllowedContentTypes[0];

            // Act
            const allowed = isComplaintAllowedContentType(contentType);

            // Assert
            expect(allowed).toBe(true);
        });

        it("returns false for a content type that is not allowed", () => {
            // Arrange
            const contentType = "image/png";

            // Act
            const allowed = isComplaintAllowedContentType(contentType);

            // Assert
            expect(allowed).toBe(false);
        });
    });
});
