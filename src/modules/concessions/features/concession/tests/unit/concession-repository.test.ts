import { beforeEach, describe, expect, it, vi } from "vitest";

const { databaseClientMock, isRecordNotFoundErrorMock } = vi.hoisted(() => ({
    databaseClientMock: {
        concession: {
            update: vi.fn(),
            delete: vi.fn(),
        },
        concessionJointConcedent: {
            deleteMany: vi.fn(),
        },
        $queryRaw: vi.fn(),
    },
    isRecordNotFoundErrorMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
    isRecordNotFoundError: isRecordNotFoundErrorMock,
}));

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { expectSuccessResult } from "@/tests/default-assertions";
import { Concession } from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const concessionName = "Концесия за морски плаж Централен";
const notFoundError = Object.assign(new Error("Record not found"), {
    code: "P2025",
});
const databaseFailure = new Error("connection reset");

function buildDraftConcession(): Concession {
    const result = Concession.create({
        concedentOrganizationId,
        law: ConcessionLaw.Zpb,
        concessionName,
        concedentName: "Кмет на община Тестово",
        concedentType: ConcedentType.State,
    });
    expectSuccessResult(result);

    return result.value.concession;
}

beforeEach(() => {
    vi.clearAllMocks();
    isRecordNotFoundErrorMock.mockImplementation(
        (error: unknown) => (error as { code?: unknown })?.code === "P2025",
    );
});

describe("concessionRepository.updateIfUnchanged", () => {
    describe("success", () => {
        it("writes the concession only while it still holds the expected status", async () => {
            // Arrange
            const concession = buildDraftConcession();
            databaseClientMock.concession.update.mockResolvedValue({});

            // Act
            const updated = await concessionRepository.updateIfUnchanged(
                concession,
                ConcessionStatus.Draft,
            );

            // Assert
            expect(updated).toBe(true);
            expect(databaseClientMock.concession.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        id: concession.id,
                        status: ConcessionStatus.Draft,
                    },
                }),
            );
        });

        it("reports a concession that changed status meanwhile as not updated", async () => {
            // Arrange
            const concession = buildDraftConcession();
            databaseClientMock.concession.update.mockRejectedValue(
                notFoundError,
            );

            // Act
            const updated = await concessionRepository.updateIfUnchanged(
                concession,
                ConcessionStatus.PendingPublication,
            );

            // Assert
            expect(updated).toBe(false);
        });
    });

    describe("failure", () => {
        it("rethrows a database failure that is not a missing row", async () => {
            // Arrange
            const concession = buildDraftConcession();
            databaseClientMock.concession.update.mockRejectedValue(
                databaseFailure,
            );

            // Act
            const updated = concessionRepository.updateIfUnchanged(
                concession,
                ConcessionStatus.Draft,
            );

            // Assert
            await expect(updated).rejects.toBe(databaseFailure);
        });
    });
});

describe("concessionRepository.findByIdForUpdate", () => {
    describe("success", () => {
        it("returns null without reading the concession when no row matches", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([]);

            // Act
            const concession = await concessionRepository.findByIdForUpdate(
                "019ee082-1de6-7000-a92b-01af505a2bb6",
            );

            // Assert
            expect(concession).toBeNull();
        });
    });
});

describe("concessionRepository.hardDeleteIfDeleted", () => {
    describe("success", () => {
        it("deletes a soft-deleted concession with its joint concedents and reports it purged", async () => {
            // Arrange
            const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
            databaseClientMock.concession.delete.mockResolvedValue({});

            // Act
            const purged =
                await concessionRepository.hardDeleteIfDeleted(concessionId);

            // Assert
            const deletedFilter = {
                id: concessionId,
                status: ConcessionStatus.Deleted,
            };
            expect(purged).toBe(true);
            expect(
                databaseClientMock.concessionJointConcedent.deleteMany,
            ).toHaveBeenCalledWith({
                where: { concession: deletedFilter },
            });
            expect(databaseClientMock.concession.delete).toHaveBeenCalledWith({
                where: deletedFilter,
            });
        });

        it("reports a concession that was restored or already purged as not purged", async () => {
            // Arrange
            databaseClientMock.concession.delete.mockRejectedValue(
                notFoundError,
            );

            // Act
            const purged = await concessionRepository.hardDeleteIfDeleted(
                "019ee082-1de6-7000-a92b-01af505a2bb6",
            );

            // Assert
            expect(purged).toBe(false);
        });
    });

    describe("failure", () => {
        it("rethrows a database failure that is not a missing row", async () => {
            // Arrange
            databaseClientMock.concession.delete.mockRejectedValue(
                databaseFailure,
            );

            // Act
            const purged = concessionRepository.hardDeleteIfDeleted(
                "019ee082-1de6-7000-a92b-01af505a2bb6",
            );

            // Assert
            await expect(purged).rejects.toBe(databaseFailure);
        });
    });
});
