import { describe, expect, it } from "vitest";

import { toDecisionDocumentVersions } from "../../decision-document-versions";

const activeStatus = "ACTIVE";
const archivedStatus = "ARCHIVED";

const olderDocument = {
    id: "decision-1",
    status: archivedStatus,
    createdAt: new Date("2026-02-01T09:00:00.000Z"),
    updatedAt: new Date("2026-02-10T09:00:00.000Z"),
};
const newerDocument = {
    id: "decision-2",
    status: activeStatus,
    createdAt: new Date("2026-03-01T09:00:00.000Z"),
    updatedAt: new Date("2026-03-01T09:00:00.000Z"),
};

describe("toDecisionDocumentVersions", () => {
    describe("success", () => {
        it("lists the newest generated document first and marks the active one", () => {
            // Arrange
            const documents = [olderDocument, newerDocument];

            // Act
            const versions = toDecisionDocumentVersions(
                documents,
                activeStatus,
            );

            // Assert
            expect(versions).toEqual([
                {
                    id: newerDocument.id,
                    isActive: true,
                    generatedAt: newerDocument.createdAt,
                    archivedAt: newerDocument.updatedAt,
                },
                {
                    id: olderDocument.id,
                    isActive: false,
                    generatedAt: olderDocument.createdAt,
                    archivedAt: olderDocument.updatedAt,
                },
            ]);
        });

        it("does not reorder the source documents", () => {
            // Arrange
            const documents = [olderDocument, newerDocument];

            // Act
            toDecisionDocumentVersions(documents, activeStatus);

            // Assert
            expect(documents).toEqual([olderDocument, newerDocument]);
        });
    });
});
