import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ProcedureDocument } from "../../domain/procedure-document";
import { ProcedureDocumentStatus } from "../../domain/procedure-document-status";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const procedureId = "00000000-0000-7000-8000-000000000001";
const documentId = "00000000-0000-7000-8000-000000000002";
const secondDocumentId = "00000000-0000-7000-8000-000000000003";

describe("ProcedureDocument.create", () => {
    describe("success", () => {
        it("creates an active, public document with a trimmed description and an initial version", () => {
            // Arrange
            const description = "  Concession documentation  ";

            // Act
            const result = ProcedureDocument.create({
                procedureId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description,
                documentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.description).toBe("Concession documentation");
            expect(result.value.isPublic).toBe(true);
            expect(result.value.status).toBe(ProcedureDocumentStatus.Active);
            expect(result.value.isDeleted).toBe(false);
            expect(result.value.entries).toHaveLength(1);
            expect(result.value.activeEntry?.documentId).toBe(documentId);
            expect(result.value.isPersisted).toBe(false);
        });
    });

    describe("failure", () => {
        it("rejects an empty description", () => {
            // Act
            const result = ProcedureDocument.create({
                procedureId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: "   ",
                documentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
        });

        it("rejects an invalid procedure id", () => {
            // Act
            const result = ProcedureDocument.create({
                procedureId: "not-a-uuid",
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: "Concession documentation",
                documentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
        });

        it("rejects an invalid document id", () => {
            // Act
            const result = ProcedureDocument.create({
                procedureId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: "Concession documentation",
                documentId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
        });

        it("rejects a document type outside the known types", () => {
            // Arrange
            const unknownType = "UNKNOWN_TYPE" as ProcedureDocumentType;

            // Act
            const result = ProcedureDocument.create({
                procedureId,
                type: unknownType,
                description: "Concession documentation",
                documentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
        });
    });
});

describe("ProcedureDocument.delete", () => {
    describe("success", () => {
        it("marks an active document as deleted", () => {
            // Arrange
            const document = createDocument();

            // Act
            const result = document.delete();

            // Assert
            expectSuccessResult(result);
            expect(document.status).toBe(ProcedureDocumentStatus.Deleted);
            expect(document.isDeleted).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects deleting an already deleted document", () => {
            // Arrange
            const document = createDocument();
            document.delete();

            // Act
            const result = document.delete();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ProcedureDocument.updateDescription", () => {
    describe("success", () => {
        it("trims and stores the new description", () => {
            // Arrange
            const document = createDocument();
            const newDescription = "  Updated description  ";

            // Act
            const result = document.updateDescription(newDescription);

            // Assert
            expectSuccessResult(result);
            expect(document.description).toBe("Updated description");
        });
    });

    describe("failure", () => {
        it("rejects an empty description", () => {
            // Arrange
            const document = createDocument();

            // Act
            const result = document.updateDescription("   ");

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
        });

        it("rejects updating a deleted document", () => {
            // Arrange
            const document = createDocument();
            document.delete();

            // Act
            const result = document.updateDescription("Updated description");

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ProcedureDocument.addVersion", () => {
    describe("success", () => {
        it("supersedes the current version and appends the new active one", () => {
            // Arrange
            const document = createDocument();
            const previousActive = document.activeEntry;

            // Act
            const result = document.addVersion(secondDocumentId);

            // Assert
            expectSuccessResult(result);
            expect(document.entries).toHaveLength(2);
            expect(previousActive?.isActive).toBe(false);
            expect(document.activeEntry?.documentId).toBe(secondDocumentId);
        });
    });

    describe("failure", () => {
        it("rejects adding a version to a deleted document", () => {
            // Arrange
            const document = createDocument();
            document.delete();

            // Act
            const result = document.addVersion(secondDocumentId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ProcedureDocument.copyForAmendment", () => {
    const amendmentProcedureId = "00000000-0000-7000-8000-000000000010";

    describe("success", () => {
        it("copies the source fields and its active entry with source back-references over the shared blob", () => {
            // Arrange
            const source = createDocument();

            // Act
            const result = source.copyForAmendment(amendmentProcedureId);

            // Assert
            expectSuccessResult(result);
            const copy = result.value;
            expect(copy.procedureId).toBe(amendmentProcedureId);
            expect(copy.id).not.toBe(source.id);
            expect(copy.type).toBe(source.type);
            expect(copy.description).toBe(source.description);
            expect(copy.isPublic).toBe(source.isPublic);
            expect(copy.status).toBe(ProcedureDocumentStatus.Active);
            expect(copy.sourceProcedureDocumentId).toBe(source.id);
            expect(copy.isPersisted).toBe(false);
            expect(copy.entries).toHaveLength(1);
            expect(copy.activeEntry?.documentId).toBe(
                source.activeEntry?.documentId,
            );
            expect(copy.activeEntry?.sourceProcedureDocumentEntryId).toBe(
                source.activeEntry?.id,
            );
            expect(copy.activeEntry?.isActive).toBe(true);
            // The copied entry is tracked as added so save() inserts it.
            expect(copy.addedEntries).toHaveLength(1);
        });

        it("copies only the active entry, leaving the version history on the original", () => {
            // Arrange
            const source = createDocument();
            source.addVersion(secondDocumentId);
            const activeEntryId = source.activeEntry?.id;

            // Act
            const result = source.copyForAmendment(amendmentProcedureId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.entries).toHaveLength(1);
            expect(
                result.value.activeEntry?.sourceProcedureDocumentEntryId,
            ).toBe(activeEntryId);
            expect(result.value.activeEntry?.documentId).toBe(secondDocumentId);
        });
    });

    describe("failure", () => {
        it("rejects a deleted source document", () => {
            // Arrange
            const source = createDocument();
            source.delete();

            // Act
            const result = source.copyForAmendment(amendmentProcedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects a source document with no active entry", () => {
            // Arrange
            const source = new ProcedureDocument({
                id: "00000000-0000-7000-8000-000000000020",
                procedureId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: "Concession documentation",
                isPublic: true,
                status: ProcedureDocumentStatus.Active,
                sourceProcedureDocumentId: null,
                entries: [
                    {
                        id: "00000000-0000-7000-8000-000000000021",
                        procedureDocumentId:
                            "00000000-0000-7000-8000-000000000020",
                        documentId,
                        activeUntil: new Date(),
                        isPublic: false,
                        sourceProcedureDocumentEntryId: null,
                    },
                ],
            });

            // Act
            const result = source.copyForAmendment(amendmentProcedureId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ProcedureDocument.applyAmendmentCopy", () => {
    const amendmentProcedureId = "00000000-0000-7000-8000-000000000010";
    const originalDocumentId = "00000000-0000-7000-8000-000000000030";
    const originalEntryId = "00000000-0000-7000-8000-000000000031";
    const amendmentDocumentId = "00000000-0000-7000-8000-000000000041";

    describe("success", () => {
        it("overwrites the original's root fields with the amendment copy's edits in place", () => {
            // Arrange
            const original = createPersistedOriginal();
            const copy = copyOf(original);
            const newDescription = "Amended description";
            copy.updateDescription(newDescription);

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            expect(original.id).toBe(originalDocumentId);
            expect(original.description).toBe(newDescription);
            expect(original.hasPendingRootChanges).toBe(true);
            expect(original.entries).toHaveLength(1);
            expect(original.activeEntry?.documentId).toBe(documentId);
            expect(original.updatedEntries).toHaveLength(1);
            expect(original.addedEntries).toHaveLength(0);
        });

        it("marks the original deleted when the amendment copy was deleted", () => {
            // Arrange
            const original = createPersistedOriginal();
            const copy = copyOf(original);
            copy.delete();

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            expect(original.isDeleted).toBe(true);
            expect(original.status).toBe(ProcedureDocumentStatus.Deleted);
        });

        it("supersedes the original's active entry and promotes a version added in the amendment", () => {
            // Arrange
            const original = createPersistedOriginal();
            const copy = copyOf(original);
            copy.addVersion(secondDocumentId);

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            expect(original.entries).toHaveLength(2);
            expect(original.activeEntry?.documentId).toBe(secondDocumentId);
            const superseded = original.entries.find(
                (entry) => entry.id === originalEntryId,
            );
            expect(superseded?.isActive).toBe(false);
            // The old original entry is tracked as updated, the promoted version
            // as added, so save() deactivates before inserting the new active one.
            expect(original.updatedEntries).toHaveLength(1);
            expect(original.addedEntries).toHaveLength(1);
            const promoted = original.addedEntries[0];
            expect(promoted?.documentId).toBe(secondDocumentId);
            expect(promoted?.sourceProcedureDocumentEntryId).toBeNull();
        });

        it("carries the amendment copy's document visibility onto the original", () => {
            // Arrange
            const original = createPersistedOriginal();
            const copy = new ProcedureDocument({
                id: amendmentDocumentId,
                procedureId: amendmentProcedureId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: "Concession documentation",
                isPublic: false,
                status: ProcedureDocumentStatus.Active,
                sourceProcedureDocumentId: originalDocumentId,
                entries: [
                    {
                        id: "00000000-0000-7000-8000-000000000042",
                        procedureDocumentId: amendmentDocumentId,
                        documentId,
                        activeUntil: null,
                        isPublic: true,
                        sourceProcedureDocumentEntryId: originalEntryId,
                    },
                ],
            });

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            expect(original.isPublic).toBe(false);
            expect(original.hasPendingRootChanges).toBe(true);
        });

        it("mirrors a superseded version's hidden visibility onto the original entry", () => {
            // Arrange
            const original = createPersistedOriginal();
            const copy = new ProcedureDocument({
                id: amendmentDocumentId,
                procedureId: amendmentProcedureId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: "Concession documentation",
                isPublic: true,
                status: ProcedureDocumentStatus.Active,
                sourceProcedureDocumentId: originalDocumentId,
                entries: [
                    {
                        id: "00000000-0000-7000-8000-000000000042",
                        procedureDocumentId: amendmentDocumentId,
                        documentId,
                        activeUntil: new Date("2026-06-20T00:00:00.000Z"),
                        isPublic: false,
                        sourceProcedureDocumentEntryId: originalEntryId,
                    },
                    {
                        id: "00000000-0000-7000-8000-000000000043",
                        procedureDocumentId: amendmentDocumentId,
                        documentId: secondDocumentId,
                        activeUntil: null,
                        isPublic: true,
                        sourceProcedureDocumentEntryId: null,
                    },
                ],
            });

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            const superseded = original.entries.find(
                (entry) => entry.id === originalEntryId,
            );
            expect(superseded?.isPublic).toBe(false);
            expect(superseded?.isActive).toBe(false);
        });
    });

    describe("failure", () => {
        it("rejects a copy entry whose source is absent from the original", () => {
            // Arrange
            const original = createPersistedOriginal();
            const copy = new ProcedureDocument({
                id: amendmentProcedureId,
                procedureId: amendmentProcedureId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: "Concession documentation",
                isPublic: true,
                status: ProcedureDocumentStatus.Active,
                sourceProcedureDocumentId: originalDocumentId,
                entries: [
                    {
                        id: "00000000-0000-7000-8000-000000000040",
                        procedureDocumentId: amendmentProcedureId,
                        documentId,
                        activeUntil: null,
                        isPublic: true,
                        sourceProcedureDocumentEntryId:
                            "00000000-0000-7000-8000-0000000000ff",
                    },
                ],
            });

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });

    function createPersistedOriginal(): ProcedureDocument {
        return new ProcedureDocument({
            id: originalDocumentId,
            procedureId,
            type: ProcedureDocumentType.ConcessionDocumentation,
            description: "Concession documentation",
            isPublic: true,
            status: ProcedureDocumentStatus.Active,
            sourceProcedureDocumentId: null,
            entries: [
                {
                    id: originalEntryId,
                    procedureDocumentId: originalDocumentId,
                    documentId,
                    activeUntil: null,
                    isPublic: true,
                    sourceProcedureDocumentEntryId: null,
                },
            ],
        });
    }

    function copyOf(original: ProcedureDocument): ProcedureDocument {
        const result = original.copyForAmendment(amendmentProcedureId);
        expectSuccessResult(result);
        return result.value;
    }
});

function createDocument(): ProcedureDocument {
    const result = ProcedureDocument.create({
        procedureId,
        type: ProcedureDocumentType.ConcessionDocumentation,
        description: "Concession documentation",
        documentId,
    });
    expectSuccessResult(result);
    return result.value;
}
