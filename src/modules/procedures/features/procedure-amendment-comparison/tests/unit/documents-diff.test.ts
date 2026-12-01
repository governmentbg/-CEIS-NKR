import { describe, expect, it } from "vitest";
import { formatDate } from "@/building-blocks/application/format";
import type { Translator } from "@/building-blocks/application/localization";
import { str } from "@/building-blocks/application/localization";
import {
    type ProcedureDocumentComparisonItem,
    ProcedureDocumentStatus,
    ProcedureDocumentType,
} from "../../../procedure-documents";
import { diffProcedureDocuments } from "../../logic/documents-diff";

const translate: Translator = (key, values) =>
    values ? `${key}(${JSON.stringify(values)})` : key;

function buildDocument(
    overrides: Partial<ProcedureDocumentComparisonItem> = {},
): ProcedureDocumentComparisonItem {
    return {
        id: "original-doc-1",
        type: ProcedureDocumentType.ConcessionDocumentation,
        description: "Description",
        status: ProcedureDocumentStatus.Active,
        sourceProcedureDocumentId: null,
        entries: [
            {
                documentId: "blob-1",
                documentName: "file.pdf",
                isActive: true,
                sourceProcedureDocumentEntryId: null,
                createdAt: new Date("2024-01-01T00:00:00.000Z"),
            },
        ],
        ...overrides,
    };
}

describe("diffProcedureDocuments", () => {
    describe("success", () => {
        it("groups every change of one document type under the same type group", () => {
            // Arrange
            const firstAdded = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: null,
            });
            const secondAdded = buildDocument({
                id: "amendment-doc-2",
                sourceProcedureDocumentId: null,
            });

            // Act
            const result = diffProcedureDocuments({
                original: [],
                amendment: [firstAdded, secondAdded],
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.typeGroups).toHaveLength(1);
            expect(result.typeGroups[0]?.changes).toHaveLength(2);
        });

        it("ignores an amendment copy whose original document is not part of the comparison", () => {
            // Arrange
            const orphanCopy = buildDocument({
                id: "amendment-doc-orphan",
                sourceProcedureDocumentId: "missing-original",
            });

            // Act
            const result = diffProcedureDocuments({
                original: [],
                amendment: [orphanCopy],
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(false);
        });

        it("reports an added document without an active file under an empty name", () => {
            // Arrange
            const inactiveOnly = buildDocument({
                id: "amendment-doc-inactive",
                sourceProcedureDocumentId: null,
                entries: [
                    {
                        documentId: "blob-retired",
                        documentName: "retired.pdf",
                        isActive: false,
                        sourceProcedureDocumentEntryId: null,
                        createdAt: new Date("2024-01-01T00:00:00.000Z"),
                    },
                ],
            });

            // Act
            const result = diffProcedureDocuments({
                original: [],
                amendment: [inactiveOnly],
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.typeGroups[0]?.changes).toEqual([
                {
                    kind: "added",
                    name: "",
                    description: inactiveOnly.description,
                },
            ]);
        });

        it("reports a new amendment document with no lineage as added", () => {
            // Arrange
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: null,
            });

            // Act
            const result = diffProcedureDocuments({
                original: [],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.typeGroups).toEqual([
                {
                    typeLabel: translate(
                        str.procedures.documents.types.concessionDocumentation,
                    ),
                    changes: [
                        {
                            kind: "added",
                            name: "file.pdf",
                            description: "Description",
                        },
                    ],
                },
            ]);
        });

        it("does not report a document the amendment both added and deleted", () => {
            // Arrange
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: null,
                status: ProcedureDocumentStatus.Deleted,
            });

            // Act
            const result = diffProcedureDocuments({
                original: [],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(false);
            expect(result.typeGroups).toEqual([]);
        });

        it("reports a deleted amendment copy as removed, using the original's name", () => {
            // Arrange
            const originalDocument = buildDocument({ id: "original-doc-1" });
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: "original-doc-1",
                status: ProcedureDocumentStatus.Deleted,
            });

            // Act
            const result = diffProcedureDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.typeGroups[0]?.changes).toEqual([
                {
                    kind: "removed",
                    name: "file.pdf",
                    description: "Description",
                },
            ]);
        });

        it("reports a description change as an updated change with the old and new description", () => {
            // Arrange
            const originalDocument = buildDocument({
                id: "original-doc-1",
                description: "Old description",
            });
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: "original-doc-1",
                description: "New description",
            });

            // Act
            const result = diffProcedureDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.typeGroups[0]?.changes).toEqual([
                {
                    kind: "updated",
                    oldName: "file.pdf",
                    newName: "file.pdf",
                    oldDescription: "Old description",
                    newDescription: "New description",
                    reuploadNoteLabel: null,
                },
            ]);
        });

        it("reports a re-uploaded file with a different name as an updated change with both names", () => {
            // Arrange
            const originalDocument = buildDocument({ id: "original-doc-1" });
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: "original-doc-1",
                entries: [
                    {
                        documentId: "blob-2",
                        documentName: "file-v2.pdf",
                        isActive: true,
                        sourceProcedureDocumentEntryId: null,
                        createdAt: new Date("2024-02-01T00:00:00.000Z"),
                    },
                ],
            });

            // Act
            const result = diffProcedureDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.typeGroups[0]?.changes).toEqual([
                {
                    kind: "updated",
                    oldName: "file.pdf",
                    newName: "file-v2.pdf",
                    oldDescription: "Description",
                    newDescription: "Description",
                    reuploadNoteLabel: null,
                },
            ]);
        });

        it("reports a re-uploaded file with the same name as an updated change with a reupload note", () => {
            // Arrange
            const originalDocument = buildDocument({ id: "original-doc-1" });
            const reuploadedAt = new Date("2024-02-01T00:00:00.000Z");
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: "original-doc-1",
                entries: [
                    {
                        documentId: "blob-2",
                        documentName: "file.pdf",
                        isActive: true,
                        sourceProcedureDocumentEntryId: null,
                        createdAt: reuploadedAt,
                    },
                ],
            });

            // Act
            const result = diffProcedureDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.typeGroups[0]?.changes).toEqual([
                {
                    kind: "updated",
                    oldName: "file.pdf",
                    newName: "file.pdf",
                    oldDescription: "Description",
                    newDescription: "Description",
                    reuploadNoteLabel: translate(
                        str.procedures.amendmentComparison.documents
                            .versionUploadedOn,
                        { date: formatDate(reuploadedAt) },
                    ),
                },
            ]);
        });

        it("reports nothing for a matched, unmodified document", () => {
            // Arrange
            const originalDocument = buildDocument({ id: "original-doc-1" });
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceProcedureDocumentId: "original-doc-1",
            });

            // Act
            const result = diffProcedureDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(false);
            expect(result.typeGroups).toEqual([]);
        });
    });
});
