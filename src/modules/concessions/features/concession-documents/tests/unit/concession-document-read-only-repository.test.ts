import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as database from "@/building-blocks/infrastructure/database";
import { concessionDocumentReadOnlyRepository } from "../../infrastructure/concession-document-read-only-repository";

const findManyMock = vi.fn();
const findDocumentsMock = vi.fn();

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentRowId = "019ee082-2000-7000-a92b-02af505a2bb6";
const otherDocumentRowId = "019ee082-6000-7000-a92b-06af505a2bb6";
const entryDocumentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const createdAt = new Date("2026-03-01T09:00:00.000Z");
const updatedAt = new Date("2026-03-02T09:00:00.000Z");

function entryRow(documentId: string) {
    return {
        id: "019ee082-3000-7000-a92b-03af505a2bb6",
        documentId,
        activeUntil: null,
        isPublic: true,
        sourceConcessionDocumentEntryId: null,
        createdAt,
    };
}

function documentRow(id: string, entries: ReturnType<typeof entryRow>[]) {
    return {
        id,
        type: "CONTRACT_ANNEX",
        description: "Приложение",
        isPublic: true,
        status: "ACTIVE",
        sourceConcessionDocumentId: null,
        createdAt,
        updatedAt,
        entries,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(database, "getDatabaseClient").mockReturnValue({
        concessionDocument: { findMany: findManyMock },
        document: { findMany: findDocumentsMock },
    } as unknown as ReturnType<typeof database.getDatabaseClient>);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("concessionDocumentReadOnlyRepository.findActiveByConcessionId", () => {
    describe("success", () => {
        it("restricts the documents and their entries to public ones when only public is requested", async () => {
            // Arrange
            findManyMock.mockResolvedValue([]);

            // Act
            await concessionDocumentReadOnlyRepository.findActiveByConcessionId(
                concessionId,
                { onlyPublic: true },
            );

            // Assert
            expect(findManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        concessionId,
                        isPublic: true,
                    }),
                    select: expect.objectContaining({
                        entries: expect.objectContaining({
                            where: { isPublic: true },
                        }),
                    }),
                }),
            );
        });

        it("leaves out a document that has no entries", async () => {
            // Arrange
            const entry = entryRow(entryDocumentId);
            findManyMock.mockResolvedValue([
                documentRow(documentRowId, []),
                documentRow(otherDocumentRowId, [entry]),
            ]);
            findDocumentsMock.mockResolvedValue([
                { id: entryDocumentId, name: "annex.pdf" },
            ]);

            // Act
            const documents =
                await concessionDocumentReadOnlyRepository.findActiveByConcessionId(
                    concessionId,
                );

            // Assert
            expect(documents.map((document) => document.id)).toEqual([
                otherDocumentRowId,
            ]);
        });

        it("names a version blank when its document cannot be found", async () => {
            // Arrange
            findManyMock.mockResolvedValue([
                documentRow(documentRowId, [entryRow(entryDocumentId)]),
            ]);
            findDocumentsMock.mockResolvedValue([]);

            // Act
            const [document] =
                await concessionDocumentReadOnlyRepository.findActiveByConcessionId(
                    concessionId,
                );

            // Assert
            expect(document?.versions[0]?.documentName).toBe("");
        });
    });
});

describe("concessionDocumentReadOnlyRepository.findAllForAmendmentComparison", () => {
    describe("success", () => {
        it("returns a concession document without entries and looks up no document names", async () => {
            // Arrange
            findManyMock.mockResolvedValue([documentRow(documentRowId, [])]);

            // Act
            const documents =
                await concessionDocumentReadOnlyRepository.findAllForAmendmentComparison(
                    concessionId,
                );

            // Assert
            expect(documents).toEqual([
                expect.objectContaining({ id: documentRowId, entries: [] }),
            ]);
            expect(findDocumentsMock).not.toHaveBeenCalled();
        });

        it("names a comparison entry blank when its document cannot be found", async () => {
            // Arrange
            findManyMock.mockResolvedValue([
                documentRow(documentRowId, [entryRow(entryDocumentId)]),
            ]);
            findDocumentsMock.mockResolvedValue([]);

            // Act
            const [document] =
                await concessionDocumentReadOnlyRepository.findAllForAmendmentComparison(
                    concessionId,
                );

            // Assert
            expect(document?.entries[0]?.documentName).toBe("");
        });
    });
});
