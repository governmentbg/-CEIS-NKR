import { beforeEach, describe, expect, it, vi } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    ensureExistingProcedureDocumentsEditableMock,
    procedureDocumentRepositorySaveMock,
} = vi.hoisted(() => ({
    ensureExistingProcedureDocumentsEditableMock: vi.fn(),
    procedureDocumentRepositorySaveMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock(
    "../../application/ensure-procedure-documents-editable/ensure-procedure-documents-editable",
    () => ({
        ensureExistingProcedureDocumentsEditable:
            ensureExistingProcedureDocumentsEditableMock,
    }),
);

vi.mock("../../infrastructure/procedure-document-repository", () => ({
    procedureDocumentRepository: {
        save: procedureDocumentRepositorySaveMock,
    },
}));

import { updateProcedureDocumentCurrentVersion } from "../../application/update-procedure-document-current-version/update-procedure-document-current-version";
import { ProcedureDocument } from "../../domain/procedure-document";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const procedure = { id: "019ee082-1de6-7000-a92b-01af505a2bb6" };
const documentId = "019ee082-1de6-7000-a92b-01af505a2bc2";

function buildDocument(
    type: ProcedureDocumentType = ProcedureDocumentType.AmendedDocumentation,
): ProcedureDocument {
    const result = ProcedureDocument.create({
        procedureId: procedure.id,
        type,
        description: "Documentation",
        documentId: createUuid(),
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
    ensureExistingProcedureDocumentsEditableMock.mockResolvedValue(success());
    procedureDocumentRepositorySaveMock.mockResolvedValue(undefined);
});

describe("updateProcedureDocumentCurrentVersion", () => {
    describe("success", () => {
        it("adds the uploaded file as the current version and saves the document", async () => {
            // Arrange
            const procedureDocument = buildDocument();
            const versionCountBefore = procedureDocument.entries.length;

            // Act
            const result = await updateProcedureDocumentCurrentVersion({
                procedure: procedure as never,
                procedureDocument,
                documentId,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedureDocument.entries).toHaveLength(
                versionCountBefore + 1,
            );
            expect(procedureDocument.activeEntry?.documentId).toBe(documentId);
            expect(procedureDocumentRepositorySaveMock).toHaveBeenCalledWith(
                procedureDocument,
            );
        });
    });

    describe("failure", () => {
        it("returns the editable failure without adding a version", async () => {
            // Arrange
            const procedureDocument = buildDocument();
            const versionCountBefore = procedureDocument.entries.length;
            const messageKeyword =
                keywords.procedures.errors
                    .procedureDocumentsChangeRequiresAmendment;
            ensureExistingProcedureDocumentsEditableMock.mockResolvedValue(
                failure({ kind: failureKind.state, messageKeyword }),
            );

            // Act
            const result = await updateProcedureDocumentCurrentVersion({
                procedure: procedure as never,
                procedureDocument,
                documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(messageKeyword);
            expect(procedureDocument.entries).toHaveLength(versionCountBefore);
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });

        it("returns the version failure without saving the document", async () => {
            // Arrange
            const procedureDocument = buildDocument();
            procedureDocument.delete();

            // Act
            const result = await updateProcedureDocumentCurrentVersion({
                procedure: procedure as never,
                procedureDocument,
                documentId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureDocumentDeleted,
            );
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });
    });
});
