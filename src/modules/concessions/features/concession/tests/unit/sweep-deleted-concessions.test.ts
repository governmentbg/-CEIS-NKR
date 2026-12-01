import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findDeletedBefore: vi.fn(),
        findByIdForUpdate: vi.fn(),
        hardDeleteIfDeleted: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: vi.fn() },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
}));

vi.mock(
    "../../../concession-documents/application/delete-concession-documents/delete-concession-documents",
    () => ({ deleteConcessionDocuments: vi.fn() }),
);

vi.mock(
    "../../../concession-publication/application/delete-concession-publications/delete-concession-publications",
    () => ({ deleteConcessionPublications: vi.fn() }),
);

vi.mock(
    "../../../concession-subcontractors/application/delete-concession-subcontracting/delete-concession-subcontracting",
    () => ({ deleteConcessionSubcontracting: vi.fn() }),
);

import { logger } from "@/building-blocks/infrastructure/logging";
import { deleteConcessionDocuments } from "../../../concession-documents/application/delete-concession-documents/delete-concession-documents";
import { deleteConcessionPublications } from "../../../concession-publication/application/delete-concession-publications/delete-concession-publications";
import { deleteConcessionSubcontracting } from "../../../concession-subcontractors/application/delete-concession-subcontracting/delete-concession-subcontracting";
import { sweepDeletedConcessions } from "../../application/sweep-deleted-concessions/sweep-deleted-concessions";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findDeletedBeforeMock = vi.mocked(concessionRepository.findDeletedBefore);
const findByIdForUpdateMock = vi.mocked(concessionRepository.findByIdForUpdate);
const hardDeleteIfDeletedMock = vi.mocked(
    concessionRepository.hardDeleteIfDeleted,
);
const deleteConcessionPublicationsMock = vi.mocked(
    deleteConcessionPublications,
);
const deleteConcessionDocumentsMock = vi.mocked(deleteConcessionDocuments);
const deleteConcessionSubcontractingMock = vi.mocked(
    deleteConcessionSubcontracting,
);

const purgeableConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const restoredConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb7";

const now = new Date("2026-10-15T09:00:00.000Z");
const retentionCutoff = new Date("2026-09-15T09:00:00.000Z");

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("sweepDeletedConcessions", () => {
    describe("success", () => {
        it("counts only the rows it purged and leaves a row restored before its turn untouched", async () => {
            // Arrange
            findDeletedBeforeMock.mockResolvedValue([
                { id: purgeableConcessionId },
                { id: restoredConcessionId },
            ] as never);
            findByIdForUpdateMock.mockImplementation(
                async (id: string) =>
                    ({
                        id,
                        status:
                            id === purgeableConcessionId
                                ? ConcessionStatus.Deleted
                                : ConcessionStatus.Draft,
                    }) as never,
            );
            hardDeleteIfDeletedMock.mockResolvedValue(true);

            // Act
            const summary = await sweepDeletedConcessions();

            // Assert
            expect(summary).toEqual({ hardDeletedCount: 1 });
            expect(findDeletedBeforeMock).toHaveBeenCalledWith(retentionCutoff);
            expect(deleteConcessionPublicationsMock).toHaveBeenCalledTimes(1);
            expect(deleteConcessionPublicationsMock).toHaveBeenCalledWith(
                purgeableConcessionId,
            );
            expect(deleteConcessionDocumentsMock).toHaveBeenCalledWith(
                purgeableConcessionId,
            );
            expect(deleteConcessionSubcontractingMock).toHaveBeenCalledWith(
                purgeableConcessionId,
            );
            expect(hardDeleteIfDeletedMock).toHaveBeenCalledTimes(1);
            expect(hardDeleteIfDeletedMock).toHaveBeenCalledWith(
                purgeableConcessionId,
            );
        });

        it("logs a row whose purge throws and carries on with the remaining rows", async () => {
            // Arrange
            const lockError = new Error("lock wait timeout");
            findDeletedBeforeMock.mockResolvedValue([
                { id: restoredConcessionId },
                { id: purgeableConcessionId },
            ] as never);
            findByIdForUpdateMock.mockImplementation(async (id: string) => {
                if (id === restoredConcessionId) {
                    throw lockError;
                }

                return { id, status: ConcessionStatus.Deleted } as never;
            });
            hardDeleteIfDeletedMock.mockResolvedValue(true);

            // Act
            const summary = await sweepDeletedConcessions();

            // Assert
            expect(summary).toEqual({ hardDeletedCount: 1 });
            expect(logger.error).toHaveBeenCalledWith(
                lockError,
                "concessions.hard-delete.failed",
                { concessionId: restoredConcessionId },
            );
            expect(hardDeleteIfDeletedMock).toHaveBeenCalledWith(
                purgeableConcessionId,
            );
        });
    });
});
