import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { expectSuccessResult } from "@/tests/default-assertions";
import { deleteAmendmentDecision } from "../../application/delete-amendment-decision/delete-amendment-decision";
import { AmendmentDecision } from "../../domain/amendment-decision";

const {
    deleteByIdMock,
    deleteDocumentByIdMock,
    executeInTransactionMock,
    findByProcedureIdMock,
    findIdsByScopeIdMock,
} = vi.hoisted(() => ({
    deleteByIdMock: vi.fn(),
    deleteDocumentByIdMock: vi.fn(),
    executeInTransactionMock: vi.fn(),
    findByProcedureIdMock: vi.fn(),
    findIdsByScopeIdMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        findIdsByScopeId: findIdsByScopeIdMock,
        deleteById: deleteDocumentByIdMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: executeInTransactionMock,
}));

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        findByProcedureId: findByProcedureIdMock,
        deleteById: deleteByIdMock,
    },
}));

beforeEach(() => {
    vi.clearAllMocks();
    executeInTransactionMock.mockImplementation(<T>(work: () => Promise<T>) =>
        work(),
    );
});

describe("deleteAmendmentDecision", () => {
    describe("success", () => {
        it("deletes the procedure's decision and then every document scoped to it, inside a transaction", async () => {
            // Arrange
            const procedureId = createUuid();
            const createResult = AmendmentDecision.create({ procedureId });
            expectSuccessResult(createResult);
            const { amendmentDecision } = createResult.value;
            const documentIds = [createUuid(), createUuid()];
            findByProcedureIdMock.mockResolvedValue(amendmentDecision);
            findIdsByScopeIdMock.mockResolvedValue(documentIds);

            // Act
            await deleteAmendmentDecision(procedureId);

            // Assert
            expect(executeInTransactionMock).toHaveBeenCalledTimes(1);
            expect(findByProcedureIdMock).toHaveBeenCalledWith(procedureId);
            expect(findIdsByScopeIdMock).toHaveBeenCalledWith(
                amendmentDecision.id,
            );
            expect(deleteByIdMock).toHaveBeenCalledWith(amendmentDecision.id);
            expect(deleteDocumentByIdMock.mock.calls).toEqual(
                documentIds.map((documentId) => [documentId]),
            );
            expect(deleteByIdMock.mock.invocationCallOrder[0]).toBeLessThan(
                deleteDocumentByIdMock.mock.invocationCallOrder[0] ?? 0,
            );
        });

        it("does nothing when the procedure has no amendment decision", async () => {
            // Arrange
            const procedureId = createUuid();
            findByProcedureIdMock.mockResolvedValue(null);

            // Act
            await deleteAmendmentDecision(procedureId);

            // Assert
            expect(findByProcedureIdMock).toHaveBeenCalledWith(procedureId);
            expect(findIdsByScopeIdMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(deleteDocumentByIdMock).not.toHaveBeenCalled();
        });
    });
});
