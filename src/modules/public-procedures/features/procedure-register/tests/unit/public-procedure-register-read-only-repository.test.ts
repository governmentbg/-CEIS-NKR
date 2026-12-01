import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicProcedureRegisterQuery } from "../../domain/public-procedure-register-query";
import { PublicProcedureStatus } from "../../domain/public-procedure-register-query";

const { findManyMock, procedureFindManyMock } = vi.hoisted(() => ({
    findManyMock: vi.fn(),
    procedureFindManyMock: vi.fn(),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        getDatabaseClient: () => ({
            procedurePublication: { findMany: findManyMock },
            procedure: { findMany: procedureFindManyMock },
        }),
    }),
);

import { publicProcedureRegisterReadOnlyRepository } from "../../infrastructure/public-procedure-register-read-only-repository";

const publishedAt = new Date("2026-09-01T00:00:00.000Z");
const exportLimit = 50;
const snapshotConcedentName = "Кмет на община Тестова";
const pageQuery: PublicProcedureRegisterQuery = {
    page: 1,
    pageSize: 20,
    order: "asc",
};

function buildNotice() {
    return {
        publishedAt,
        procedure: {
            id: "procedure-1",
            batch: null,
            concessionName: "Sunny Beach",
            isAboveEuropeanThreshold: false,
            status: PublicProcedureStatus.Open,
            procedureType: null,
            concessionSubjectType: null,
            concedentName: snapshotConcedentName,
            organization: { concedent: null },
            jointConcedents: [],
            terminationDecision: null,
            concession: null,
        },
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findManyMock.mockResolvedValue([buildNotice()]);
    procedureFindManyMock.mockResolvedValue([]);
});

describe("publicProcedureRegisterReadOnlyRepository.findAllForExport", () => {
    describe("success", () => {
        it("maps a notice without batch, concedent profile or joint concedent to empty register values beside the stated concedent name", async () => {
            // Arrange
            findManyMock.mockResolvedValue([buildNotice()]);

            // Act
            const items =
                await publicProcedureRegisterReadOnlyRepository.findAllForExport(
                    pageQuery,
                    exportLimit,
                );

            // Assert
            expect(items).toEqual([
                {
                    id: "procedure-1",
                    publicationNumber: null,
                    batchStatus: null,
                    batchProcedures: [],
                    concessionName: "Sunny Beach",
                    isAboveEuropeanThreshold: false,
                    status: PublicProcedureStatus.Open,
                    procedureType: null,
                    concessionSubjectType: null,
                    isJointConcession: false,
                    concedentName: snapshotConcedentName,
                    concedentType: null,
                    jointConcedentNames: [],
                    noticePublishedAt: publishedAt,
                    terminatedAt: null,
                    concession: null,
                },
            ]);
        });

        it("orders the export by procedure status with the procedure id as the tie-breaker", async () => {
            // Arrange
            const statusSortQuery: PublicProcedureRegisterQuery = {
                ...pageQuery,
                sortBy: "status",
                order: "desc",
            };

            // Act
            await publicProcedureRegisterReadOnlyRepository.findAllForExport(
                statusSortQuery,
                exportLimit,
            );

            // Assert
            expect(procedureFindManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ status: "desc" }, { id: "desc" }],
                    take: exportLimit,
                }),
            );
        });
    });
});
