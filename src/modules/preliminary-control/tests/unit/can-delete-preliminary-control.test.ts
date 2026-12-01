import { describe, expect, it } from "vitest";
import { canDeletePreliminaryControl } from "../../domain/can-delete-preliminary-control";

describe("canDeletePreliminaryControl", () => {
    describe("success", () => {
        it("returns true while no version of either document has a PDF", () => {
            // Arrange
            const documents = [{ documentId: null }, { documentId: null }];

            // Act
            const canDelete = canDeletePreliminaryControl(documents);

            // Assert
            expect(canDelete).toBe(true);
        });

        it("returns false once any version has a PDF", () => {
            // Arrange
            const documents = [
                { documentId: null },
                { documentId: "0199a5c1-0000-7000-8000-000000000002" },
            ];

            // Act
            const canDelete = canDeletePreliminaryControl(documents);

            // Assert
            expect(canDelete).toBe(false);
        });
    });
});
