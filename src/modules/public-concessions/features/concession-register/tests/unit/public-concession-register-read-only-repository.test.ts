import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    noticeCountMock,
    noticeFindManyMock,
    concessionCountMock,
    concessionFindManyMock,
} = vi.hoisted(() => ({
    noticeCountMock: vi.fn(),
    noticeFindManyMock: vi.fn(),
    concessionCountMock: vi.fn(),
    concessionFindManyMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        concessionPublication: {
            count: noticeCountMock,
            findMany: noticeFindManyMock,
        },
        concession: {
            count: concessionCountMock,
            findMany: concessionFindManyMock,
        },
    }),
    containsInsensitive: (value: string) => ({
        contains: value,
        mode: "insensitive",
    }),
}));

import { specialConcessionLaws } from "@/building-blocks/domain/concession-law";
import type { PublicConcessionFilterCriteria } from "../../domain/public-concession-register-query";
import { publicConcessionRegisterReadOnlyRepository } from "../../infrastructure/public-concession-register-read-only-repository";

const exportLimit = 50;
const publishedAt = new Date("2026-02-04T00:00:00.000Z");
const snapshotConcedentName = "Кмет на община Тестова";

function buildConcession(concedent: unknown) {
    return {
        id: "11111111-1111-7111-8111-111111111111",
        publicationNumber: "2026/0001",
        concessionName: "Плажове",
        status: "PUBLISHED",
        law: "ZK",
        isAboveEuropeanThreshold: false,
        placesOfPerformance: null,
        procedureId: null,
        procedurePublicationNumber: null,
        concedentName: snapshotConcedentName,
        jointConcedents: [],
        organization: { concedent },
    };
}

const notSpecialLawCondition = {
    law: { notIn: [...specialConcessionLaws] },
};
const contractDate = new Date("2024-02-01T10:00:00.000Z");

function concessionConditionsOfCountedNotices(): unknown[] {
    return noticeCountMock.mock.calls[0][0].where.concession.AND;
}

function buildNotice(concedent: unknown) {
    return { publishedAt, concession: buildConcession(concedent) };
}

beforeEach(() => {
    vi.clearAllMocks();
    noticeCountMock.mockResolvedValue(0);
    noticeFindManyMock.mockResolvedValue([]);
    concessionCountMock.mockResolvedValue(0);
    concessionFindManyMock.mockResolvedValue([]);
});

describe("publicConcessionRegisterReadOnlyRepository.findAllForExport", () => {
    describe("success", () => {
        it("orders the export by the publication date of the notice when sorted by opening", async () => {
            // Arrange
            const query = { sortBy: "openedAt", order: "asc" } as never;

            // Act
            await publicConcessionRegisterReadOnlyRepository.findAllForExport(
                query,
                exportLimit,
            );

            // Assert
            expect(noticeFindManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
                    take: exportLimit,
                }),
            );
        });

        it("orders the export by the publication number when sorted by it", async () => {
            // Arrange
            const query = {
                sortBy: "publicationNumber",
                order: "desc",
            } as never;

            // Act
            await publicConcessionRegisterReadOnlyRepository.findAllForExport(
                query,
                exportLimit,
            );

            // Assert
            expect(concessionFindManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ publicationNumber: "desc" }, { id: "desc" }],
                    take: exportLimit,
                }),
            );
        });

        it("orders the export by status when sorted by it", async () => {
            // Arrange
            const query = { sortBy: "status", order: "asc" } as never;

            // Act
            await publicConcessionRegisterReadOnlyRepository.findAllForExport(
                query,
                exportLimit,
            );

            // Assert
            expect(concessionFindManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ status: "asc" }, { id: "asc" }],
                }),
            );
        });

        it("states the concession's own concedent name and no concedent type for a notice whose organization has no concedent record", async () => {
            // Arrange
            const query = { sortBy: "openedAt", order: "asc" } as never;
            noticeFindManyMock.mockResolvedValue([buildNotice(null)]);

            // Act
            const items =
                await publicConcessionRegisterReadOnlyRepository.findAllForExport(
                    query,
                    exportLimit,
                );

            // Assert
            expect(items).toHaveLength(1);
            expect(items[0]?.concedentName).toBe(snapshotConcedentName);
            expect(items[0]?.concedentType).toBeNull();
            expect(items[0]?.openedAt).toEqual(publishedAt);
        });

        it("appends the migrated concessions without a published award notice after the dated ones, with no opening date", async () => {
            // Arrange
            const query = { sortBy: "openedAt", order: "desc" } as never;
            noticeFindManyMock.mockResolvedValue([buildNotice(null)]);
            concessionFindManyMock.mockResolvedValue([
                {
                    ...buildConcession(null),
                    id: "22222222-2222-7222-8222-222222222222",
                },
            ]);

            // Act
            const items =
                await publicConcessionRegisterReadOnlyRepository.findAllForExport(
                    query,
                    exportLimit,
                );

            // Assert
            expect(items.map((item) => item.openedAt)).toEqual([
                publishedAt,
                null,
            ]);
            expect(concessionFindManyMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ publicationNumber: "desc" }, { id: "desc" }],
                    skip: 0,
                    take: exportLimit - 1,
                    where: expect.objectContaining({
                        AND: expect.arrayContaining([
                            expect.objectContaining({ isMigrated: true }),
                        ]),
                    }),
                }),
            );
        });

        it("leaves out every hidden basic-data value of a special-law row although its columns still hold them", async () => {
            // Arrange
            const query = { sortBy: "openedAt", order: "asc" } as never;
            noticeFindManyMock.mockResolvedValue([
                {
                    publishedAt,
                    concession: {
                        ...buildConcession(null),
                        law: "ZUCHK",
                        objectShortDescription: "Остарял обект",
                        placesOfPerformance: [
                            { settlement: "00151", municipality: "BGS04" },
                        ],
                        concessionaireName: "Остарял концесионер ЕООД",
                        contractSignedOn: contractDate,
                        contractStartsOn: contractDate,
                    },
                },
            ]);

            // Act
            const items =
                await publicConcessionRegisterReadOnlyRepository.findAllForExport(
                    query,
                    exportLimit,
                );

            // Assert
            expect(items[0]).toEqual(
                expect.objectContaining({
                    concessionName: "Плажове",
                    law: "ZUCHK",
                    objectShortDescription: null,
                    placesOfPerformance: [],
                    concessionaireName: null,
                    contractSignedOn: null,
                    contractStartsOn: null,
                }),
            );
        });

        it("reads the opening date off the published award notice when sorted by a concession column", async () => {
            // Arrange
            const query = { sortBy: "concessionName", order: "asc" } as never;
            concessionFindManyMock.mockResolvedValue([
                { ...buildConcession(null), publications: [{ publishedAt }] },
                {
                    ...buildConcession(null),
                    id: "22222222-2222-7222-8222-222222222222",
                    publications: [],
                },
            ]);

            // Act
            const items =
                await publicConcessionRegisterReadOnlyRepository.findAllForExport(
                    query,
                    exportLimit,
                );

            // Assert
            expect(items.map((item) => item.openedAt)).toEqual([
                publishedAt,
                null,
            ]);
        });
    });
});

describe("publicConcessionRegisterReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it.each<[string, PublicConcessionFilterCriteria]>([
            ["a concessionaire", { concessionaireName: "Концесионер" }],
            ["a district", { districtIds: ["VRC"] }],
            ["a municipality", { municipalityIds: ["VRC01"] }],
            ["a settlement", { settlementIds: ["00151"] }],
            [
                "a contract signed from date",
                { contractSignedFrom: contractDate },
            ],
            ["a contract signed to date", { contractSignedTo: contractDate }],
            [
                "a contract start from date",
                { contractStartsFrom: contractDate },
            ],
            ["a contract start to date", { contractStartsTo: contractDate }],
        ])(
            "leaves special-law concessions out when filtered by %s",
            async (_criterion, criteria) => {
                // Arrange
                const query = { page: 1, pageSize: 20, ...criteria } as never;

                // Act
                await publicConcessionRegisterReadOnlyRepository.findAll(query);

                // Assert
                expect(concessionConditionsOfCountedNotices()).toContainEqual(
                    notSpecialLawCondition,
                );
            },
        );

        it("keeps special-law concessions when no criterion on their hidden data is set", async () => {
            // Arrange
            const query = {
                page: 1,
                pageSize: 20,
                concessionName: "Плаж",
                terminatedFrom: contractDate,
            } as never;

            // Act
            await publicConcessionRegisterReadOnlyRepository.findAll(query);

            // Assert
            expect(concessionConditionsOfCountedNotices()).not.toContainEqual(
                notSpecialLawCondition,
            );
        });
    });
});
