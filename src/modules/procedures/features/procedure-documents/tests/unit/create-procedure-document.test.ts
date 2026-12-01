import { beforeEach, describe, expect, it, vi } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ProcedureDocument } from "../../domain/procedure-document";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";

const {
    ensureProcedureDocumentsAddableMock,
    ensureExistingDocumentsEditableMock,
    findActiveByProcedureAndTypeMock,
    procedureDocumentRepositorySaveMock,
} = vi.hoisted(() => ({
    ensureProcedureDocumentsAddableMock: vi.fn(),
    ensureExistingDocumentsEditableMock: vi.fn(),
    findActiveByProcedureAndTypeMock: vi.fn(),
    procedureDocumentRepositorySaveMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

vi.mock(
    "../../application/ensure-procedure-documents-editable/ensure-procedure-documents-editable",
    () => ({
        ensureProcedureDocumentsAddable: ensureProcedureDocumentsAddableMock,
    }),
);

vi.mock("../../infrastructure/procedure-document-repository", () => ({
    procedureDocumentRepository: {
        findActiveByProcedureAndType: findActiveByProcedureAndTypeMock,
        save: procedureDocumentRepositorySaveMock,
    },
}));

import { createProcedureDocument } from "../../application/create-procedure-document/create-procedure-document";

const procedure = {
    id: "019ee082-1de6-7000-a92b-01af505a2bb6",
    ensureExistingDocumentsEditable: ensureExistingDocumentsEditableMock,
};
const documentId = "019ee082-1de6-7000-a92b-01af505a2bc2";
const description = "Заповед за откриване на процедурата";

function buildExistingDocument(): ProcedureDocument {
    const result = ProcedureDocument.create({
        procedureId: procedure.id,
        type: ProcedureDocumentType.ConcessionJustification,
        description: "Previous description",
        documentId: createUuid(),
    });
    expectSuccessResult(result);

    return result.value;
}

function createInput(
    type: ProcedureDocumentType,
    overrides: { documentId?: string; description?: string } = {},
) {
    return {
        procedure: procedure as never,
        documentId,
        type,
        description,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    ensureProcedureDocumentsAddableMock.mockResolvedValue(success());
    ensureExistingDocumentsEditableMock.mockReturnValue(success());
    findActiveByProcedureAndTypeMock.mockResolvedValue(null);
    procedureDocumentRepositorySaveMock.mockResolvedValue(undefined);
});

describe("createProcedureDocument", () => {
    describe("success", () => {
        it("registers a new document of a type the procedure does not hold yet", async () => {
            // Arrange
            const input = createInput(
                ProcedureDocumentType.ConcessionJustification,
            );

            // Act
            const result = await createProcedureDocument(input);

            // Assert
            expectSuccessResult(result);
            const [savedDocument] =
                procedureDocumentRepositorySaveMock.mock.calls[0];
            expect(procedureDocumentRepositorySaveMock).toHaveBeenCalledTimes(
                1,
            );
            expect(savedDocument.id).toBe(result.value.procedureDocumentId);
            expect(savedDocument.procedureId).toBe(procedure.id);
            expect(savedDocument.description).toBe(description);
            expect(savedDocument.activeEntry.documentId).toBe(documentId);
        });

        it("registers a new document while existing documents may change only through an amendment", async () => {
            // Arrange
            ensureExistingDocumentsEditableMock.mockReturnValue(
                failure({
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.procedures.errors
                            .procedureDocumentsChangeRequiresAmendment,
                }),
            );
            const input = createInput(ProcedureDocumentType.Other);

            // Act
            const result = await createProcedureDocument(input);

            // Assert
            expectSuccessResult(result);
            const [savedDocument] =
                procedureDocumentRepositorySaveMock.mock.calls[0];
            expect(savedDocument.id).toBe(result.value.procedureDocumentId);
            expect(savedDocument.activeEntry.documentId).toBe(documentId);
        });

        it("adds a version to the active document of a single-type document the procedure already holds", async () => {
            // Arrange
            const existing = buildExistingDocument();
            findActiveByProcedureAndTypeMock.mockResolvedValue(existing);
            const input = createInput(
                ProcedureDocumentType.ConcessionJustification,
            );

            // Act
            const result = await createProcedureDocument(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.procedureDocumentId).toBe(existing.id);
            expect(existing.description).toBe(description);
            expect(existing.entries).toHaveLength(2);
            expect(existing.activeEntry?.documentId).toBe(documentId);
            expect(procedureDocumentRepositorySaveMock).toHaveBeenCalledWith(
                existing,
            );
        });
    });

    describe("failure", () => {
        it("rejects a document that cannot be registered without saving it", async () => {
            // Arrange
            const invalidDocumentId = "not-a-uuid";

            // Act
            const result = await createProcedureDocument(
                createInput(ProcedureDocumentType.ConcessionDocumentation, {
                    documentId: invalidDocumentId,
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });

        it("refuses to replace a single-type document while existing documents may change only through an amendment", async () => {
            // Arrange
            const existing = buildExistingDocument();
            const descriptionBefore = existing.description;
            const entryCountBefore = existing.entries.length;
            findActiveByProcedureAndTypeMock.mockResolvedValue(existing);
            const messageKeyword =
                keywords.procedures.errors
                    .procedureDocumentsChangeRequiresAmendment;
            ensureExistingDocumentsEditableMock.mockReturnValue(
                failure({ kind: failureKind.state, messageKeyword }),
            );

            // Act
            const result = await createProcedureDocument(
                createInput(ProcedureDocumentType.ConcessionJustification),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(messageKeyword);
            expect(existing.description).toBe(descriptionBefore);
            expect(existing.entries).toHaveLength(entryCountBefore);
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });

        it("returns the description failure when replacing a single-type document", async () => {
            // Arrange
            const existing = buildExistingDocument();
            const entryCountBefore = existing.entries.length;
            findActiveByProcedureAndTypeMock.mockResolvedValue(existing);
            const blankDescription = "   ";

            // Act
            const result = await createProcedureDocument(
                createInput(ProcedureDocumentType.ConcessionJustification, {
                    description: blankDescription,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
            expect(existing.entries).toHaveLength(entryCountBefore);
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });

        it("returns the version failure when replacing a single-type document", async () => {
            // Arrange
            const existing = buildExistingDocument();
            findActiveByProcedureAndTypeMock.mockResolvedValue(existing);
            const invalidDocumentId = "not-a-uuid";

            // Act
            const result = await createProcedureDocument(
                createInput(ProcedureDocumentType.ConcessionJustification, {
                    documentId: invalidDocumentId,
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(procedureDocumentRepositorySaveMock).not.toHaveBeenCalled();
        });
    });
});
