import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const {
    findByProcedureIdMock,
    deleteByProcedureIdMock,
    deleteDocumentsByOpeningDecisionIdMock,
    deleteBlobMock,
} = vi.hoisted(() => ({
    findByProcedureIdMock: vi.fn(),
    deleteByProcedureIdMock: vi.fn(),
    deleteDocumentsByOpeningDecisionIdMock: vi.fn(),
    deleteBlobMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/document", () => ({
    documentService: { deleteById: deleteBlobMock },
}));
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: {
        findByProcedureId: findByProcedureIdMock,
        deleteByProcedureId: deleteByProcedureIdMock,
    },
}));
vi.mock("../../infrastructure/opening-decision-document-repository", () => ({
    openingDecisionDocumentRepository: {
        deleteByOpeningDecisionId: deleteDocumentsByOpeningDecisionIdMock,
    },
}));

const { deleteProcedureOpeningDecision } = await import(
    "../../application/delete-procedure-opening-decision/delete-procedure-opening-decision"
);

const procedureId = createUuid();
const openingDecisionId = createUuid();
const signedDocumentId = createUuid();
const generatedDocumentId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    deleteDocumentsByOpeningDecisionIdMock.mockResolvedValue([
        generatedDocumentId,
    ]);
});

describe("deleteProcedureOpeningDecision", () => {
    describe("success", () => {
        it("does nothing when the procedure has no opening decision", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue(null);

            // Act
            await deleteProcedureOpeningDecision(procedureId);

            // Assert
            expect(findByProcedureIdMock).toHaveBeenCalledWith(procedureId);
            expect(deleteByProcedureIdMock).not.toHaveBeenCalled();
            expect(deleteBlobMock).not.toHaveBeenCalled();
        });

        it("deletes the decision and each generated document blob, including the signed one", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue({
                id: openingDecisionId,
                signedOpeningDecisionDocumentId: signedDocumentId,
            });

            // Act
            await deleteProcedureOpeningDecision(procedureId);

            // Assert
            expect(deleteDocumentsByOpeningDecisionIdMock).toHaveBeenCalledWith(
                openingDecisionId,
            );
            expect(deleteByProcedureIdMock).toHaveBeenCalledWith(procedureId);
            expect(deleteBlobMock).toHaveBeenCalledWith(generatedDocumentId);
            expect(deleteBlobMock).toHaveBeenCalledWith(signedDocumentId);
        });

        it("deletes only the generated document blobs when the decision is unsigned", async () => {
            // Arrange
            findByProcedureIdMock.mockResolvedValue({
                id: openingDecisionId,
                signedOpeningDecisionDocumentId: null,
            });

            // Act
            await deleteProcedureOpeningDecision(procedureId);

            // Assert
            expect(deleteBlobMock).toHaveBeenCalledTimes(1);
            expect(deleteBlobMock).toHaveBeenCalledWith(generatedDocumentId);
        });
    });
});
