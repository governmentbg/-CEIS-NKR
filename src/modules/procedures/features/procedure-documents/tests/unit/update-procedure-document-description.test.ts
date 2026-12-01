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

import { updateProcedureDocumentDescription } from "../../application/update-procedure-document-description/update-procedure-document-description";
import { ProcedureDocument } from "../../domain/procedure-document";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const procedure = { id: "019ee082-1de6-7000-a92b-01af505a2bb6" };
const description = "Заповед за откриване на процедурата";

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

describe("updateProcedureDocumentDescription", () => {
    describe("success", () => {
        it("updates the description of an editable document and saves it", async () => {
            // Arrange
            const procedureDocument = buildDocument();

            // Act
            const result = await updateProcedureDocumentDescription({
                procedure: procedure as never,
                procedureDocument,
                description,
            });

            // Assert
            expectSuccessResult(result);
            expect(procedureDocument.description).toBe(description);
            expect(procedureDocumentRepositorySaveMock).toHaveBeenCalledWith(
                procedureDocument,
            );
        });
    });

    describe("failure", () => {
        it("returns the editable failure without changing the description", async () => {
            // Arrange
            const procedureDocument = buildDocument();
            const originalDescription = procedureDocument.description;
            const messageKeyword =
                keywords.procedures.errors
                    .procedureDocumentsChangeRequiresAmendment;
            ensureExistingProcedureDocumentsEditableMock.mockResolvedValue(
                failure({ kind: failureKind.state, messageKeyword }),
            );

            // Act
            const result = await updateProcedureDocumentDescription({
                procedure: procedure as never,
                procedureDocument,
                description,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(messageKeyword);
            expect(procedureDocument.description).toBe(originalDescription);
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });

        it("returns the description failure without saving the document", async () => {
            // Arrange
            const procedureDocument = buildDocument();
            const originalDescription = procedureDocument.description;
            const blankDescription = "   ";

            // Act
            const result = await updateProcedureDocumentDescription({
                procedure: procedure as never,
                procedureDocument,
                description: blankDescription,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
            expect(procedureDocument.description).toBe(originalDescription);
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });
    });
});
