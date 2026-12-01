import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as database from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const mocks = {
    update: vi.fn(),
    deleteRow: vi.fn(),
    deleteJointConcedents: vi.fn(),
    queryRaw: vi.fn(),
    findUnique: vi.fn(),
};

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

function buildProcedure() {
    return {
        id: procedureId,
        businessActivities: [],
        cpvAdditional: [],
        constructionSubTypes: [],
        servicesSubTypes: [],
        awardCriteria: null,
    } as never;
}

function recordNotFoundError() {
    return new Prisma.PrismaClientKnownRequestError(
        "Record to update not found.",
        {
            code: "P2025",
            clientVersion: "test",
        },
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(database, "getDatabaseClient").mockReturnValue({
        procedure: {
            update: mocks.update,
            delete: mocks.deleteRow,
            findUnique: mocks.findUnique,
        },
        procedureJointConcedent: {
            deleteMany: mocks.deleteJointConcedents,
        },
        $queryRaw: mocks.queryRaw,
    } as unknown as ReturnType<typeof database.getDatabaseClient>);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("procedureRepository", () => {
    describe("success", () => {
        it("returns null when no procedure row is found under its lock", async () => {
            // Arrange
            mocks.queryRaw.mockResolvedValue([]);

            // Act
            const procedure =
                await procedureRepository.findByIdForUpdate(procedureId);

            // Assert
            expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
            expect(mocks.findUnique).not.toHaveBeenCalled();
            expect(procedure).toBeNull();
        });

        it("returns false when the procedure is no longer deleted at purge time", async () => {
            // Arrange
            mocks.deleteRow.mockRejectedValue(recordNotFoundError());

            // Act
            const purged =
                await procedureRepository.hardDeleteIfDeleted(procedureId);

            // Assert
            const deletedFilter = {
                id: procedureId,
                status: ProcedureStatus.Deleted,
            };
            expect(mocks.deleteJointConcedents).toHaveBeenCalledWith({
                where: { procedure: deletedFilter },
            });
            expect(mocks.deleteRow).toHaveBeenCalledWith({
                where: deletedFilter,
            });
            expect(purged).toBe(false);
        });
    });

    describe("failure", () => {
        it("rethrows an update failure that is not a missing row", async () => {
            // Arrange
            const updateError = new Error("connection lost");
            mocks.update.mockRejectedValue(updateError);

            // Act
            const attempt = procedureRepository.updateIfUnchanged(
                buildProcedure(),
                {
                    status: ProcedureStatus.Draft,
                },
            );

            // Assert
            await expect(attempt).rejects.toBe(updateError);
        });

        it("rethrows a purge failure that is not a missing row", async () => {
            // Arrange
            const deleteError = new Error("connection lost");
            mocks.deleteRow.mockRejectedValue(deleteError);

            // Act
            const attempt =
                procedureRepository.hardDeleteIfDeleted(procedureId);

            // Assert
            await expect(attempt).rejects.toBe(deleteError);
        });
    });
});
