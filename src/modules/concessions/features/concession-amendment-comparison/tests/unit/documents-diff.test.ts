import { describe, expect, it } from "vitest";
import { formatDate } from "@/building-blocks/application/format";
import type { Translator } from "@/building-blocks/application/localization";
import { str } from "@/building-blocks/application/localization";
import { ConcessionDocumentStatus } from "../../../concession-documents/domain/concession-document-status";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import type { ConcessionDocumentComparisonItem } from "../../../concession-documents/infrastructure/concession-document-read-only-repository";
import { diffConcessionDocuments } from "../../logic/documents-diff";

const translate: Translator = (key, values) =>
    values ? `${key}(${JSON.stringify(values)})` : key;

const contractTypeLabel = translate(
    str.concessions.documentType.contractOriginal,
);

function buildDocument(
    overrides: Partial<ConcessionDocumentComparisonItem> = {},
): ConcessionDocumentComparisonItem {
    return {
        id: "original-doc-1",
        type: ConcessionDocumentType.ContractOriginal,
        description: "Договор за концесия",
        status: ConcessionDocumentStatus.Active,
        sourceConcessionDocumentId: null,
        entries: [
            {
                documentId: "blob-1",
                documentName: "contract.pdf",
                isActive: true,
                sourceConcessionDocumentEntryId: null,
                createdAt: new Date("2026-01-01T00:00:00.000Z"),
            },
        ],
        ...overrides,
    };
}

describe("diffConcessionDocuments", () => {
    describe("success", () => {
        it("reports a new amendment document with no lineage as added", () => {
            // Arrange
            const addedDescription = "Допълнително споразумение";
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                type: ConcessionDocumentType.AmendmentAgreement,
                description: addedDescription,
                sourceConcessionDocumentId: null,
            });

            // Act
            const result = diffConcessionDocuments({
                original: [],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.typeGroups).toEqual([
                {
                    typeLabel: translate(
                        str.concessions.documentType.amendmentAgreement,
                    ),
                    changes: [
                        {
                            kind: "added",
                            name: "contract.pdf",
                            description: addedDescription,
                        },
                    ],
                },
            ]);
        });

        it("ignores a document added and deleted again inside the amendment", () => {
            // Arrange
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceConcessionDocumentId: null,
                status: ConcessionDocumentStatus.Deleted,
            });

            // Act
            const result = diffConcessionDocuments({
                original: [],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result).toEqual({ hasChanges: false, typeGroups: [] });
        });

        it("reports a copy the amendment deleted as removed, named after the original", () => {
            // Arrange
            const originalDocument = buildDocument();
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceConcessionDocumentId: originalDocument.id,
                status: ConcessionDocumentStatus.Deleted,
            });

            // Act
            const result = diffConcessionDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.typeGroups).toEqual([
                {
                    typeLabel: contractTypeLabel,
                    changes: [
                        {
                            kind: "removed",
                            name: "contract.pdf",
                            description: originalDocument.description,
                        },
                    ],
                },
            ]);
        });

        it("reports a changed description on the matched copy", () => {
            // Arrange
            const newDescription = "Договор за концесия (актуализиран)";
            const originalDocument = buildDocument();
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceConcessionDocumentId: originalDocument.id,
                description: newDescription,
            });

            // Act
            const result = diffConcessionDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.typeGroups).toEqual([
                {
                    typeLabel: contractTypeLabel,
                    changes: [
                        {
                            kind: "updated",
                            oldName: "contract.pdf",
                            newName: "contract.pdf",
                            oldDescription: originalDocument.description,
                            newDescription,
                            reuploadNoteLabel: null,
                        },
                    ],
                },
            ]);
        });

        it("notes the upload date when a new version replaced the file under the same name", () => {
            // Arrange
            const reuploadedAt = new Date("2026-05-05T00:00:00.000Z");
            const originalDocument = buildDocument();
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceConcessionDocumentId: originalDocument.id,
                entries: [
                    {
                        documentId: "blob-2",
                        documentName: "contract.pdf",
                        isActive: true,
                        sourceConcessionDocumentEntryId: null,
                        createdAt: reuploadedAt,
                    },
                ],
            });

            // Act
            const result = diffConcessionDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            const change = result.typeGroups[0]?.changes[0];
            expect(change).toMatchObject({
                kind: "updated",
                reuploadNoteLabel: translate(
                    str.concessions.amendmentComparison.documents
                        .versionUploadedOn,
                    { date: formatDate(reuploadedAt) },
                ),
            });
        });

        it("reports a removed copy whose original has no active entry under an empty name", () => {
            // Arrange
            const originalDocument = buildDocument({ entries: [] });
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceConcessionDocumentId: originalDocument.id,
                status: ConcessionDocumentStatus.Deleted,
            });

            // Act
            const result = diffConcessionDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result.typeGroups).toEqual([
                {
                    typeLabel: contractTypeLabel,
                    changes: [
                        {
                            kind: "removed",
                            name: "",
                            description: originalDocument.description,
                        },
                    ],
                },
            ]);
        });

        it("groups two removals of the same type under one heading", () => {
            // Arrange
            const firstOriginal = buildDocument({ id: "original-doc-1" });
            const secondOriginal = buildDocument({
                id: "original-doc-2",
                description: "Допълнителен договор",
            });
            const deletedCopy = (original: ConcessionDocumentComparisonItem) =>
                buildDocument({
                    id: `amendment-${original.id}`,
                    sourceConcessionDocumentId: original.id,
                    status: ConcessionDocumentStatus.Deleted,
                });

            // Act
            const result = diffConcessionDocuments({
                original: [firstOriginal, secondOriginal],
                amendment: [
                    deletedCopy(firstOriginal),
                    deletedCopy(secondOriginal),
                ],
                translate,
            });

            // Assert
            expect(result.typeGroups).toEqual([
                {
                    typeLabel: contractTypeLabel,
                    changes: [
                        {
                            kind: "removed",
                            name: "contract.pdf",
                            description: firstOriginal.description,
                        },
                        {
                            kind: "removed",
                            name: "contract.pdf",
                            description: secondOriginal.description,
                        },
                    ],
                },
            ]);
        });

        it("ignores an amendment copy whose original is no longer part of the comparison", () => {
            // Arrange
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceConcessionDocumentId: "missing-original-id",
            });

            // Act
            const result = diffConcessionDocuments({
                original: [],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result).toEqual({ hasChanges: false, typeGroups: [] });
        });

        it("reports no changes when the copy is untouched", () => {
            // Arrange
            const originalDocument = buildDocument();
            const amendmentDocument = buildDocument({
                id: "amendment-doc-1",
                sourceConcessionDocumentId: originalDocument.id,
            });

            // Act
            const result = diffConcessionDocuments({
                original: [originalDocument],
                amendment: [amendmentDocument],
                translate,
            });

            // Assert
            expect(result).toEqual({ hasChanges: false, typeGroups: [] });
        });
    });
});
