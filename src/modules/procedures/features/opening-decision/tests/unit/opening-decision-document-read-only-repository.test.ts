import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: vi.fn(),
}));

import { createUuid } from "@/building-blocks/domain/ids";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { openingDecisionDocumentReadOnlyRepository } from "../../infrastructure/opening-decision-document-read-only-repository";

const findFirstMock = vi.fn();
const findManyMock = vi.fn();

const openingDecisionId = createUuid();
const documentId = createUuid();
const publicationDocumentId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDatabaseClient).mockReturnValue({
        openingDecisionDocument: {
            findFirst: findFirstMock,
            findMany: findManyMock,
        },
    } as never);
});

describe("openingDecisionDocumentReadOnlyRepository.findActiveReferenceByType", () => {
    describe("success", () => {
        it("returns null when no active document of the type exists", async () => {
            // Arrange
            findFirstMock.mockResolvedValue(null);

            // Act
            const reference =
                await openingDecisionDocumentReadOnlyRepository.findActiveReferenceByType(
                    openingDecisionId,
                    OpeningDecisionDocumentType.ConcedentSignature,
                );

            // Assert
            expect(reference).toBeNull();
        });

        it("returns the reference to the active document of the type", async () => {
            // Arrange
            findFirstMock.mockResolvedValue({
                openingDecisionId,
                documentId,
                publicationDocumentId,
            });

            // Act
            const reference =
                await openingDecisionDocumentReadOnlyRepository.findActiveReferenceByType(
                    openingDecisionId,
                    OpeningDecisionDocumentType.ConcedentSignature,
                );

            // Assert
            expect(reference).toMatchObject({
                openingDecisionId,
                documentId,
                publicationDocumentId,
            });
            expect(findFirstMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        openingDecisionId,
                        type: OpeningDecisionDocumentType.ConcedentSignature,
                    }),
                }),
            );
        });
    });
});

describe("openingDecisionDocumentReadOnlyRepository.findAllByOpeningDecisionId", () => {
    describe("success", () => {
        it("lists the decision's documents with their type cast to the domain union", async () => {
            // Arrange
            const rowId = createUuid();
            const createdAt = new Date("2026-10-01T08:00:00.000Z");
            findManyMock.mockResolvedValue([
                {
                    id: rowId,
                    type: OpeningDecisionDocumentType.CouncilApproval,
                    status: "ACTIVE",
                    documentId,
                    publicationDocumentId: null,
                    createdAt,
                    updatedAt: createdAt,
                },
            ]);

            // Act
            const documents =
                await openingDecisionDocumentReadOnlyRepository.findAllByOpeningDecisionId(
                    openingDecisionId,
                );

            // Assert
            expect(documents).toHaveLength(1);
            expect(documents[0]).toMatchObject({
                id: rowId,
                type: OpeningDecisionDocumentType.CouncilApproval,
                status: "ACTIVE",
                documentId,
            });
        });
    });
});
