import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ProcedureDocument } from "../../domain/procedure-document";
import { ProcedureDocumentStatus } from "../../domain/procedure-document-status";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const {
    countActiveByProcedureAndTypeMock,
    ensureExistingProcedureDocumentsEditableMock,
    procedureDocumentRepositorySaveMock,
} = vi.hoisted(() => ({
    countActiveByProcedureAndTypeMock: vi.fn(),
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
        countActiveByProcedureAndType: countActiveByProcedureAndTypeMock,
        save: procedureDocumentRepositorySaveMock,
    },
}));

import { updateProcedureDocumentStatus } from "../../application/update-procedure-document-status/update-procedure-document-status";

const procedure = { id: "019ee082-1de6-7000-a92b-01af505a2bb6" };
const procedureId = procedure.id;

function buildDocument(type: ProcedureDocumentType): ProcedureDocument {
    const result = ProcedureDocument.create({
        procedureId,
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
    countActiveByProcedureAndTypeMock.mockResolvedValue(2);
    procedureDocumentRepositorySaveMock.mockResolvedValue(undefined);
});

describe("updateProcedureDocumentStatus", () => {
    describe("success", () => {
        it("deletes an optional document without counting the remaining ones", async () => {
            // Arrange
            const procedureDocument = buildDocument(
                ProcedureDocumentType.AmendedDocumentation,
            );

            // Act
            const result = await updateProcedureDocumentStatus({
                procedure: procedure as never,
                procedureDocument,
            });

            // Assert
            expectSuccessResult(result);
            expect(countActiveByProcedureAndTypeMock).not.toHaveBeenCalled();
            expect(procedureDocument.status).toBe(
                ProcedureDocumentStatus.Deleted,
            );
            expect(procedureDocumentRepositorySaveMock).toHaveBeenCalledWith(
                procedureDocument,
            );
        });

        it("deletes a required document while another active one of its type remains", async () => {
            // Arrange
            const procedureDocument = buildDocument(
                ProcedureDocumentType.ConcessionDocumentation,
            );

            // Act
            const result = await updateProcedureDocumentStatus({
                procedure: procedure as never,
                procedureDocument,
            });

            // Assert
            expectSuccessResult(result);
            expect(countActiveByProcedureAndTypeMock).toHaveBeenCalledWith(
                procedureId,
                ProcedureDocumentType.ConcessionDocumentation,
            );
            expect(procedureDocument.status).toBe(
                ProcedureDocumentStatus.Deleted,
            );
            expect(procedureDocumentRepositorySaveMock).toHaveBeenCalledWith(
                procedureDocument,
            );
        });
    });

    describe("failure", () => {
        it("returns the editable failure without deleting the document", async () => {
            // Arrange
            const procedureDocument = buildDocument(
                ProcedureDocumentType.AmendedDocumentation,
            );
            const messageKeyword =
                keywords.procedures.errors
                    .procedureDocumentsChangeRequiresAmendment;
            ensureExistingProcedureDocumentsEditableMock.mockResolvedValue(
                failure({ kind: failureKind.state, messageKeyword }),
            );

            // Act
            const result = await updateProcedureDocumentStatus({
                procedure: procedure as never,
                procedureDocument,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(messageKeyword);
            expect(procedureDocument.status).toBe(
                ProcedureDocumentStatus.Active,
            );
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });

        it("rejects deleting the last active document of a required type", async () => {
            // Arrange
            countActiveByProcedureAndTypeMock.mockResolvedValue(1);
            const procedureDocument = buildDocument(
                ProcedureDocumentType.ConcessionJustification,
            );

            // Act
            const result = await updateProcedureDocumentStatus({
                procedure: procedure as never,
                procedureDocument,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .procedureDocumentLastRequiredCannotBeDeleted,
            );
            expect(procedureDocument.status).toBe(
                ProcedureDocumentStatus.Active,
            );
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });

        it("returns the delete failure without saving the document", async () => {
            // Arrange
            const procedureDocument = buildDocument(
                ProcedureDocumentType.AmendedDocumentation,
            );
            procedureDocument.delete();

            // Act
            const result = await updateProcedureDocumentStatus({
                procedure: procedure as never,
                procedureDocument,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.procedureDocumentAlreadyDeleted,
            );
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });
    });
});
