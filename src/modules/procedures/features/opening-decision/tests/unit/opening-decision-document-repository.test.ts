import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: vi.fn(),
}));

import { createUuid } from "@/building-blocks/domain/ids";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { openingDecisionDocumentRepository } from "../../infrastructure/opening-decision-document-repository";

const findManyMock = vi.fn();
const deleteMock = vi.fn();

const openingDecisionId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDatabaseClient).mockReturnValue({
        openingDecisionDocument: { findMany: findManyMock, delete: deleteMock },
    } as never);
});

describe("openingDecisionDocumentRepository.deleteByOpeningDecisionId", () => {
    describe("success", () => {
        it("deletes each document row and returns the blob ids it referenced without duplicates", async () => {
            // Arrange
            const rowId = createUuid();
            const secondRowId = createUuid();
            const documentId = createUuid();
            const publicationDocumentId = createUuid();
            findManyMock.mockResolvedValue([
                { id: rowId, documentId, publicationDocumentId: null },
                {
                    id: secondRowId,
                    documentId: createUuid(),
                    publicationDocumentId,
                },
            ]);

            // Act
            const documentIds =
                await openingDecisionDocumentRepository.deleteByOpeningDecisionId(
                    openingDecisionId,
                );

            // Assert
            expect(findManyMock).toHaveBeenCalledWith(
                expect.objectContaining({ where: { openingDecisionId } }),
            );
            expect(deleteMock).toHaveBeenCalledTimes(2);
            expect(deleteMock).toHaveBeenCalledWith({ where: { id: rowId } });
            expect(deleteMock).toHaveBeenCalledWith({
                where: { id: secondRowId },
            });
            expect(documentIds).toHaveLength(3);
            expect(documentIds).toContain(documentId);
            expect(documentIds).toContain(publicationDocumentId);
        });

        it("returns no blob ids when the decision has no documents", async () => {
            // Arrange
            findManyMock.mockResolvedValue([]);

            // Act
            const documentIds =
                await openingDecisionDocumentRepository.deleteByOpeningDecisionId(
                    openingDecisionId,
                );

            // Assert
            expect(documentIds).toEqual([]);
            expect(deleteMock).not.toHaveBeenCalled();
        });
    });
});
