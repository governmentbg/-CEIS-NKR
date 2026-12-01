import { describe, expect, it } from "vitest";

import {
    canDeleteProcedureDocument,
    toAvailableProcedureDocumentTypes,
    toProcedureDocumentSections,
} from "../../components/procedure-document-grouping";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";
import type { ProcedureDocumentListItem } from "../../infrastructure/procedure-document-read-only-repository";

function buildDocument(
    type: ProcedureDocumentType,
    id = `${type}-1`,
): ProcedureDocumentListItem {
    return {
        id,
        type,
        description: `${type} description`,
        isPublic: true,
        versions: [],
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        updatedAt: new Date("2026-03-12T10:00:00.000Z"),
    };
}

describe("toProcedureDocumentSections", () => {
    describe("success", () => {
        it("keeps both required types when the procedure has no documents", () => {
            // Act
            const sections = toProcedureDocumentSections([]);

            // Assert
            expect(sections.map((section) => section.type)).toEqual([
                ProcedureDocumentType.ConcessionDocumentation,
                ProcedureDocumentType.ConcessionJustification,
            ]);
            expect(
                sections.every((section) => section.documents.length === 0),
            ).toBe(true);
        });

        it("omits a non-required type that has no documents", () => {
            // Act
            const sections = toProcedureDocumentSections([]);

            // Assert
            expect(sections.map((section) => section.type)).not.toContain(
                ProcedureDocumentType.Other,
            );
        });

        it("includes a non-required type once it holds a document", () => {
            // Arrange
            const document = buildDocument(
                ProcedureDocumentType.ClarificationsAndInfo,
            );

            // Act
            const sections = toProcedureDocumentSections([document]);

            // Assert
            const section = sections.find(
                (candidate) =>
                    candidate.type ===
                    ProcedureDocumentType.ClarificationsAndInfo,
            );
            expect(section?.documents).toEqual([document]);
            expect(section?.isRequired).toBe(false);
        });

        it("groups documents under the section matching their type", () => {
            // Arrange
            const first = buildDocument(
                ProcedureDocumentType.ConcessionDocumentation,
                "first",
            );
            const second = buildDocument(
                ProcedureDocumentType.ConcessionDocumentation,
                "second",
            );
            const other = buildDocument(ProcedureDocumentType.Other, "other");

            // Act
            const sections = toProcedureDocumentSections([
                first,
                second,
                other,
            ]);

            // Assert
            const documentation = sections.find(
                (section) =>
                    section.type ===
                    ProcedureDocumentType.ConcessionDocumentation,
            );
            expect(documentation?.documents).toEqual([first, second]);
        });
    });
});

describe("toAvailableProcedureDocumentTypes", () => {
    describe("success", () => {
        it("returns every type when the procedure has no documents", () => {
            // Arrange
            const allTypes = Object.values(ProcedureDocumentType);

            // Act
            const availableTypes = toAvailableProcedureDocumentTypes([]);

            // Assert
            expect(availableTypes).toEqual(allTypes);
        });

        it("drops a single-upload type that already holds a document", () => {
            // Arrange
            const justification = buildDocument(
                ProcedureDocumentType.ConcessionJustification,
            );

            // Act
            const availableTypes = toAvailableProcedureDocumentTypes([
                justification,
            ]);

            // Assert
            expect(availableTypes).not.toContain(
                ProcedureDocumentType.ConcessionJustification,
            );
        });

        it("keeps a multiple-upload type that already holds a document", () => {
            // Arrange
            const documentation = buildDocument(
                ProcedureDocumentType.ConcessionDocumentation,
            );

            // Act
            const availableTypes = toAvailableProcedureDocumentTypes([
                documentation,
            ]);

            // Assert
            expect(availableTypes).toContain(
                ProcedureDocumentType.ConcessionDocumentation,
            );
        });
    });
});

describe("canDeleteProcedureDocument", () => {
    describe("success", () => {
        it("returns false for the last document of a required type", () => {
            // Arrange
            const document = buildDocument(
                ProcedureDocumentType.ConcessionDocumentation,
            );

            // Act / Assert
            expect(canDeleteProcedureDocument(document, [document])).toBe(
                false,
            );
        });

        it("returns true for a required type that holds a sibling document", () => {
            // Arrange
            const document = buildDocument(
                ProcedureDocumentType.ConcessionDocumentation,
                "first",
            );
            const sibling = buildDocument(
                ProcedureDocumentType.ConcessionDocumentation,
                "second",
            );

            // Act / Assert
            expect(
                canDeleteProcedureDocument(document, [document, sibling]),
            ).toBe(true);
        });

        it("returns true for the last document of a non-required type", () => {
            // Arrange
            const document = buildDocument(ProcedureDocumentType.Other);

            // Act / Assert
            expect(canDeleteProcedureDocument(document, [document])).toBe(true);
        });
    });
});
