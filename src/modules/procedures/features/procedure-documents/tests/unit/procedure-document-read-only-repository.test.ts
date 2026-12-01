import { beforeEach, describe, expect, it, vi } from "vitest";

const { documentFindManyMock, procedureDocumentFindManyMock } = vi.hoisted(
    () => ({
        documentFindManyMock: vi.fn(),
        procedureDocumentFindManyMock: vi.fn(),
    }),
);

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        document: { findMany: documentFindManyMock },
        procedureDocument: { findMany: procedureDocumentFindManyMock },
    }),
}));

import { procedureDocumentReadOnlyRepository } from "../../infrastructure/procedure-document-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentWithVersionId = "019ee082-1de6-7000-a92b-01af505a2bd1";
const documentWithoutVersionsId = "019ee082-1de6-7000-a92b-01af505a2bd2";
const entryDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc3";
const createdAt = new Date("2026-06-20T00:00:00.000Z");

function buildRow(id: string, entries: unknown[]) {
    return {
        id,
        type: "CONCESSION_JUSTIFICATION",
        description: "Обосновка",
        isPublic: true,
        status: "ACTIVE",
        sourceProcedureDocumentId: null,
        createdAt,
        updatedAt: createdAt,
        entries,
    };
}

const entry = {
    id: "019ee082-1de6-7000-a92b-01af505a2bc4",
    documentId: entryDocumentId,
    activeUntil: null,
    isPublic: true,
    createdAt,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("procedureDocumentReadOnlyRepository.findActiveByProcedureId", () => {
    describe("success", () => {
        it("names a version with an empty name when its file is no longer in the registry", async () => {
            // Arrange
            procedureDocumentFindManyMock.mockResolvedValue([
                buildRow(documentWithVersionId, [entry]),
            ]);
            documentFindManyMock.mockResolvedValue([]);

            // Act
            const items =
                await procedureDocumentReadOnlyRepository.findActiveByProcedureId(
                    procedureId,
                );

            // Assert
            expect(items[0]?.versions[0]?.documentName).toBe("");
        });

        it("lists only the documents that have a version, naming each version by its file", async () => {
            // Arrange
            procedureDocumentFindManyMock.mockResolvedValue([
                buildRow(documentWithVersionId, [entry]),
                buildRow(documentWithoutVersionsId, []),
            ]);
            documentFindManyMock.mockResolvedValue([
                { id: entryDocumentId, name: "justification.pdf" },
            ]);

            // Act
            const items =
                await procedureDocumentReadOnlyRepository.findActiveByProcedureId(
                    procedureId,
                );

            // Assert
            expect(items).toHaveLength(1);
            expect(items[0]).toMatchObject({
                id: documentWithVersionId,
                versions: [
                    {
                        documentId: entryDocumentId,
                        documentName: "justification.pdf",
                        isActive: true,
                    },
                ],
            });
        });
    });
});

describe("procedureDocumentReadOnlyRepository.findAllForAmendmentComparison", () => {
    describe("success", () => {
        it("names an entry with an empty name when its file is no longer in the registry", async () => {
            // Arrange
            procedureDocumentFindManyMock.mockResolvedValue([
                buildRow(documentWithVersionId, [entry]),
            ]);
            documentFindManyMock.mockResolvedValue([]);

            // Act
            const items =
                await procedureDocumentReadOnlyRepository.findAllForAmendmentComparison(
                    procedureId,
                );

            // Assert
            expect(items[0]?.entries).toEqual([
                expect.objectContaining({
                    documentId: entryDocumentId,
                    documentName: "",
                }),
            ]);
        });
    });
});
