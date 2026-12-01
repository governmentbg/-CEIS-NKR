import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ConcessionDocument } from "../../domain/concession-document";
import { ConcessionDocumentEntry } from "../../domain/concession-document-entry";
import { ConcessionDocumentType } from "../../domain/concession-document-type";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const documentId = "019ee082-1de6-7000-a92b-01af505a2bb8";
const newVersionDocumentId = "019ee082-1de6-7000-a92b-01af505a2bb9";
const concessionDocumentId = "019ee082-1de6-7000-a92b-01af505a2bba";
const amendmentConcessionDocumentId = "019ee082-1de6-7000-a92b-01af505a2bbb";
const sourceEntryId = "019ee082-1de6-7000-a92b-01af505a2bbc";
const description = "Концесионен договор";

// A persisted original: the repository reconstitutes documents through the
// constructor, and only a persisted document can be copied into an amendment.
function buildPersistedContract(): ConcessionDocument {
    const created = ConcessionDocument.create({
        concessionId,
        law: ConcessionLaw.Zuchk,
        type: ConcessionDocumentType.ContractOriginal,
        description,
        documentId,
    });
    expectSuccessResult(created);
    const document = created.value;
    const entry = document.activeEntry;

    return new ConcessionDocument({
        id: document.id,
        concessionId,
        type: document.type,
        description: document.description,
        isPublic: document.isPublic,
        status: document.status,
        sourceConcessionDocumentId: null,
        entries: [
            {
                id: entry?.id ?? "",
                concessionDocumentId: document.id,
                documentId,
                activeUntil: null,
                isPublic: true,
                sourceConcessionDocumentEntryId: null,
            },
        ],
    });
}

describe("ConcessionDocument.copyForAmendment", () => {
    describe("success", () => {
        it("re-parents a copy onto the amendment over the same document blob, back-referencing the source and its active entry", () => {
            // Arrange
            const original = buildPersistedContract();
            const originalEntry = original.activeEntry;

            // Act
            const result = original.copyForAmendment(amendmentConcessionId);

            // Assert
            expectSuccessResult(result);
            const copy = result.value;
            expect(copy.id).not.toBe(original.id);
            expect(copy.concessionId).toBe(amendmentConcessionId);
            expect(copy.type).toBe(original.type);
            expect(copy.description).toBe(description);
            expect(copy.isPublic).toBe(original.isPublic);
            expect(copy.sourceConcessionDocumentId).toBe(original.id);
            expect(copy.isPersisted).toBe(false);
            expect(copy.entries).toHaveLength(1);
            const copiedEntry = copy.activeEntry;
            expect(copiedEntry?.documentId).toBe(documentId);
            expect(copiedEntry?.sourceConcessionDocumentEntryId).toBe(
                originalEntry?.id,
            );
        });

        it("copies only the active version, leaving the version history on the original", () => {
            // Arrange
            const original = buildPersistedContract();
            expectSuccessResult(original.addVersion(newVersionDocumentId));

            // Act
            const result = original.copyForAmendment(amendmentConcessionId);

            // Assert
            expectSuccessResult(result);
            expect(original.entries).toHaveLength(2);
            expect(result.value.entries).toHaveLength(1);
            expect(result.value.activeEntry?.documentId).toBe(
                newVersionDocumentId,
            );
        });
    });

    describe("failure", () => {
        it("refuses a deleted document, which the amendment has no baseline for", () => {
            // Arrange
            const original = buildPersistedContract();
            expectSuccessResult(original.delete());

            // Act
            const result = original.copyForAmendment(amendmentConcessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("refuses a document that is already an amendment copy", () => {
            // Arrange
            const original = buildPersistedContract();
            const copyResult = original.copyForAmendment(amendmentConcessionId);
            expectSuccessResult(copyResult);
            const copy = copyResult.value;

            // Act
            const result = copy.copyForAmendment(amendmentConcessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcessionDocumentEntry.copyForAmendment", () => {
    describe("success", () => {
        it("re-parents a fresh active entry over the same document blob, back-referencing the source entry", () => {
            // Arrange
            const source = new ConcessionDocumentEntry({
                id: sourceEntryId,
                concessionDocumentId,
                documentId,
                activeUntil: null,
                isPublic: false,
                sourceConcessionDocumentEntryId: null,
            });

            // Act
            const result = source.copyForAmendment(
                amendmentConcessionDocumentId,
            );

            // Assert
            expectSuccessResult(result);
            const copy = result.value;
            expect(copy.id).not.toBe(sourceEntryId);
            expect(copy.concessionDocumentId).toBe(
                amendmentConcessionDocumentId,
            );
            expect(copy.documentId).toBe(documentId);
            expect(copy.isActive).toBe(true);
            expect(copy.isPublic).toBe(false);
            expect(copy.sourceConcessionDocumentEntryId).toBe(sourceEntryId);
        });
    });

    describe("failure", () => {
        it("refuses an entry that is already an amendment copy", () => {
            // Arrange
            const alreadyCopied = new ConcessionDocumentEntry({
                id: "019ee082-1de6-7000-a92b-01af505a2bbd",
                concessionDocumentId,
                documentId,
                activeUntil: null,
                isPublic: true,
                sourceConcessionDocumentEntryId: sourceEntryId,
            });

            // Act
            const result = alreadyCopied.copyForAmendment(
                amendmentConcessionDocumentId,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcessionDocument.applyAmendmentCopy", () => {
    describe("success", () => {
        it("syncs the copy's description and visibility onto the original in place", () => {
            // Arrange
            const original = buildPersistedContract();
            const copyResult = original.copyForAmendment(amendmentConcessionId);
            expectSuccessResult(copyResult);
            const copy = copyResult.value;
            const amendedDescription = "Концесионен договор (изменен)";
            expectSuccessResult(copy.updateDescription(amendedDescription));

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            expect(original.description).toBe(amendedDescription);
            expect(original.hasPendingRootChanges).toBe(true);
            expect(original.entries).toHaveLength(1);
        });

        it("promotes a version added inside the amendment onto the original as a fresh entry", () => {
            // Arrange
            const original = buildPersistedContract();
            const originalEntryId = original.activeEntry?.id;
            const copyResult = original.copyForAmendment(amendmentConcessionId);
            expectSuccessResult(copyResult);
            const copy = copyResult.value;
            expectSuccessResult(copy.addVersion(newVersionDocumentId));

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            expect(original.entries).toHaveLength(2);
            expect(original.activeEntry?.documentId).toBe(newVersionDocumentId);
            expect(
                original.activeEntry?.sourceConcessionDocumentEntryId,
            ).toBeNull();
            const supersededEntry = original.entries.find(
                (entry) => entry.id === originalEntryId,
            );
            expect(supersededEntry?.isActive).toBe(false);
        });

        it("carries a deletion made inside the amendment back onto the original", () => {
            // Arrange
            const original = buildPersistedContract();
            const copyResult = original.copyForAmendment(amendmentConcessionId);
            expectSuccessResult(copyResult);
            const copy = copyResult.value;
            expectSuccessResult(copy.delete());

            // Act
            const result = original.applyAmendmentCopy(copy);

            // Assert
            expectSuccessResult(result);
            expect(original.isDeleted).toBe(true);
        });
    });

    describe("failure", () => {
        it("refuses a copy whose source entry is not on this original", () => {
            // Arrange
            const original = buildPersistedContract();
            const otherOriginal = buildPersistedContract();
            const copyResult = otherOriginal.copyForAmendment(
                amendmentConcessionId,
            );
            expectSuccessResult(copyResult);

            // Act
            const result = original.applyAmendmentCopy(copyResult.value);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
