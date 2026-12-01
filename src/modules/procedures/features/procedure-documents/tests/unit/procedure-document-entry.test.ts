import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ProcedureDocumentEntry } from "../../domain/procedure-document-entry";

const procedureDocumentId = "00000000-0000-7000-8000-000000000001";
const documentId = "00000000-0000-7000-8000-000000000002";

describe("ProcedureDocumentEntry.create", () => {
    describe("success", () => {
        it("creates an active, public entry", () => {
            // Act
            const result = ProcedureDocumentEntry.create({
                procedureDocumentId,
                documentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.isActive).toBe(true);
            expect(result.value.isPublic).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects an invalid document id", () => {
            // Act
            const result = ProcedureDocumentEntry.create({
                procedureDocumentId,
                documentId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
        });
    });
});

describe("ProcedureDocumentEntry.copyForAmendment", () => {
    describe("success", () => {
        it("creates a fresh active entry over the shared blob carrying the source reference and its visibility", () => {
            // Arrange
            const source = createHiddenSupersededEntry();
            const newProcedureDocumentId =
                "00000000-0000-7000-8000-000000000009";

            // Act
            const copy = source.copyForAmendment(newProcedureDocumentId);

            // Assert
            expect(copy.procedureDocumentId).toBe(newProcedureDocumentId);
            expect(copy.documentId).toBe(source.documentId);
            expect(copy.isActive).toBe(true);
            expect(copy.isPublic).toBe(false);
            expect(copy.sourceProcedureDocumentEntryId).toBe(source.id);
            expect(copy.id).not.toBe(source.id);
        });
    });
});

describe("ProcedureDocumentEntry.copyForOriginal", () => {
    describe("success", () => {
        it("promotes a superseded, hidden amendment version to a fresh original entry over the shared blob", () => {
            // Arrange
            const source = createHiddenSupersededEntry();
            const originalDocumentId = "00000000-0000-7000-8000-000000000009";

            // Act
            const promoted = source.copyForOriginal(originalDocumentId);

            // Assert
            expect(promoted.procedureDocumentId).toBe(originalDocumentId);
            expect(promoted.documentId).toBe(source.documentId);
            expect(promoted.isActive).toBe(false);
            expect(promoted.isPublic).toBe(false);
            expect(promoted.sourceProcedureDocumentEntryId).toBeNull();
            expect(promoted.id).not.toBe(source.id);
        });

        it("keeps an active amendment version active on the promoted original entry", () => {
            // Arrange
            const source = createEntry();
            const originalDocumentId = "00000000-0000-7000-8000-000000000009";

            // Act
            const promoted = source.copyForOriginal(originalDocumentId);

            // Assert
            expect(promoted.isActive).toBe(true);
            expect(promoted.isPublic).toBe(true);
        });
    });
});

describe("ProcedureDocumentEntry.syncFromAmendmentCopy", () => {
    describe("success", () => {
        it("supersedes and hides the original entry to match a copy edited in the amendment", () => {
            // Arrange
            const original = createEntry();
            const copy = createHiddenSupersededEntry(original.id);

            // Act
            original.syncFromAmendmentCopy(copy);

            // Assert
            expect(original.isActive).toBe(false);
            expect(original.isPublic).toBe(false);
            expect(original.activeUntil).toEqual(copy.activeUntil);
        });

        it("leaves the original entry active when the copy was not superseded", () => {
            // Arrange
            const original = createEntry();
            const copy = original.copyForAmendment(procedureDocumentId);

            // Act
            original.syncFromAmendmentCopy(copy);

            // Assert
            expect(original.isActive).toBe(true);
            expect(original.isPublic).toBe(true);
        });
    });
});

function createHiddenSupersededEntry(
    sourceProcedureDocumentEntryId: string | null = null,
): ProcedureDocumentEntry {
    return new ProcedureDocumentEntry({
        id: "00000000-0000-7000-8000-000000000003",
        procedureDocumentId,
        documentId,
        activeUntil: new Date("2026-06-20T00:00:00.000Z"),
        isPublic: false,
        sourceProcedureDocumentEntryId,
    });
}

function createEntry(): ProcedureDocumentEntry {
    const result = ProcedureDocumentEntry.create({
        procedureDocumentId,
        documentId,
    });
    expectSuccessResult(result);
    return result.value;
}
