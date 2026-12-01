import { beforeEach, describe, expect, it, vi } from "vitest";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        concession: {
            findMany: vi.fn(),
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            count: vi.fn(),
        },
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
    registerAuditActorSessionResolver: vi.fn(),
    containsInsensitive: (value: string) => ({
        contains: value,
        mode: "insensitive",
    }),
}));

import { specialConcessionLaws } from "@/building-blocks/domain/concession-law";
import {
    districts,
    municipalities,
} from "@/building-blocks/domain/nomenclatures";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const noticeWindowStart = new Date("2026-07-01T00:00:00.000Z");
const noticeWindowEnd = new Date("2026-08-01T00:00:00.000Z");

function buildCriteria(
    overrides: Partial<
        Parameters<typeof concessionReadOnlyRepository.findPubliclyVisible>[0]
    > = {},
) {
    return {
        noticePublishedFrom: noticeWindowStart,
        noticePublishedBefore: noticeWindowEnd,
        ...overrides,
    };
}

function publiclyVisibleConditions(callIndex = 0): unknown[] {
    const [visibility] = publiclyVisibleWhere(callIndex).AND as [
        { AND: unknown[] },
    ];

    return visibility.AND;
}

function publiclyVisibleWhere(callIndex = 0): { AND: unknown[] } {
    return databaseClientMock.concession.findMany.mock.calls[callIndex][0]
        .where;
}

beforeEach(() => {
    vi.clearAllMocks();
    databaseClientMock.concession.findMany.mockResolvedValue([]);
    databaseClientMock.concession.count.mockResolvedValue(0);
});

describe("concessionReadOnlyRepository.findPubliclyVisible", () => {
    describe("success", () => {
        it("matches concessions by the concedent names resolved for a concedent-name search", async () => {
            // Arrange
            const organizationIds = ["org-a", "org-b"];

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({
                    concedentNameMatchOrganizationIds: organizationIds,
                }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                OR: [
                    { concedentOrganizationId: { in: organizationIds } },
                    {
                        jointConcedents: {
                            some: { organizationId: { in: organizationIds } },
                        },
                    },
                ],
            });
        });

        it("matches joint concessions as their own kind alongside the concedent-type matches", async () => {
            // Arrange
            const stateOrganizationIds = ["org-state"];

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({
                    concessionKinds: ["joint", "state"],
                    concessionKindMatchOrganizationIds: stateOrganizationIds,
                }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                OR: [
                    { jointConcedents: { some: {} } },
                    {
                        jointConcedents: { none: {} },
                        concedentOrganizationId: { in: stateOrganizationIds },
                    },
                ],
            });
        });

        it("matches joint concessions alone without a non-joint condition when only joint is asked for", async () => {
            // Arrange
            const concessionKinds: ("joint" | "state" | "municipal")[] = [
                "joint",
            ];

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ concessionKinds }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                OR: [{ jointConcedents: { some: {} } }],
            });
        });

        it("matches concessions by the concessionaire name they contain", async () => {
            // Arrange
            const concessionaireName = "Морски плажове";

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ concessionaireName }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                concessionaireName: expect.objectContaining({
                    contains: concessionaireName,
                }),
            });
        });

        it.each([
            ["a concessionaire", { concessionaireName: "Морски плажове" }],
            ["a district", { districtIds: ["VRC"] }],
            ["a municipality", { municipalityIds: ["VRC01"] }],
            ["a settlement", { settlementIds: ["00151"] }],
        ])(
            "leaves special-law concessions out when filtered by %s",
            async (_criterion, criteria) => {
                // Act
                await concessionReadOnlyRepository.findPubliclyVisible(
                    buildCriteria(criteria),
                );

                // Assert
                expect(publiclyVisibleConditions()).toContainEqual({
                    law: { notIn: [...specialConcessionLaws] },
                });
            },
        );

        it("keeps special-law concessions when no criterion on their hidden data is set", async () => {
            // Arrange
            const concessionName = "Плаж";

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ concessionName }),
            );

            // Assert
            expect(publiclyVisibleConditions()).not.toContainEqual({
                law: { notIn: [...specialConcessionLaws] },
            });
        });

        it("matches concessions of the requested subject types", async () => {
            // Arrange
            const subjectTypes = ["SEA_BEACH"] as never;

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ subjectTypes }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                concessionSubjectType: { in: ["SEA_BEACH"] },
            });
        });

        it("matches concessions by whether they exceed the European threshold", async () => {
            // Arrange
            const isAboveEuropeanThreshold = true;

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ isAboveEuropeanThreshold }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                isAboveEuropeanThreshold,
            });
        });

        it.each([
            [true, { not: null }],
            [false, null],
        ])(
            "matches concessions by whether they have a related procedure when it is %s",
            async (hasRelatedProcedure, expectedProcedureId) => {
                // Arrange
                const criteria = buildCriteria({ hasRelatedProcedure });

                // Act
                await concessionReadOnlyRepository.findPubliclyVisible(
                    criteria,
                );

                // Assert
                expect(publiclyVisibleConditions()).toContainEqual({
                    procedureId: expectedProcedureId,
                });
            },
        );

        it("matches non-joint kinds without a concedent restriction when no type match is supplied", async () => {
            // Arrange
            const concessionKinds: ("joint" | "state" | "municipal")[] = [
                "municipal",
            ];

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ concessionKinds }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                OR: [{ jointConcedents: { none: {} } }],
            });
        });

        it("matches concessions whose places of performance fall in the named districts' municipalities", async () => {
            // Arrange
            const district = districts.all[0];
            const municipalityIds = municipalities
                .getByDistrictId(district.id)
                .map((municipality) => municipality.id);

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ districtIds: [district.id] }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                OR: municipalityIds.map((municipalityId) => ({
                    placesOfPerformance: {
                        array_contains: [{ municipality: municipalityId }],
                    },
                })),
            });
        });

        it("matches concessions whose places of performance name the given municipalities", async () => {
            // Arrange
            const municipalityId = "municipality-1";

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ municipalityIds: [municipalityId] }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                OR: [
                    {
                        placesOfPerformance: {
                            array_contains: [{ municipality: municipalityId }],
                        },
                    },
                ],
            });
        });

        it("matches concessions whose places of performance name the given settlements", async () => {
            // Arrange
            const settlementId = "settlement-1";

            // Act
            await concessionReadOnlyRepository.findPubliclyVisible(
                buildCriteria({ settlementIds: [settlementId] }),
            );

            // Assert
            expect(publiclyVisibleConditions()).toContainEqual({
                OR: [
                    {
                        placesOfPerformance: {
                            array_contains: [{ settlement: settlementId }],
                        },
                    },
                ],
            });
        });
    });
});

describe("concessionReadOnlyRepository.findPubliclyVisibleById", () => {
    describe("success", () => {
        it("returns null when no publicly visible concession has the id", async () => {
            // Arrange
            databaseClientMock.concession.findFirst.mockResolvedValue(null);

            // Act
            const concession =
                await concessionReadOnlyRepository.findPubliclyVisibleById(
                    concessionId,
                );

            // Assert
            expect(concession).toBeNull();
            expect(
                databaseClientMock.concession.findFirst,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({ id: concessionId }),
                }),
            );
        });
    });
});

describe("concessionReadOnlyRepository.findByProcedureIdReference", () => {
    describe("success", () => {
        it("returns null for a procedure that no concession carries", async () => {
            // Arrange
            databaseClientMock.concession.findUnique.mockResolvedValue(null);

            // Act
            const reference =
                await concessionReadOnlyRepository.findByProcedureIdReference(
                    "019ee082-1de6-7000-a92b-01af505a2bbd",
                );

            // Assert
            expect(reference).toBeNull();
        });
    });
});

describe("concessionReadOnlyRepository.findProcedureReference", () => {
    describe("success", () => {
        it("returns null when the concession does not exist", async () => {
            // Arrange
            databaseClientMock.concession.findUnique.mockResolvedValue(null);

            // Act
            const reference =
                await concessionReadOnlyRepository.findProcedureReference(
                    concessionId,
                );

            // Assert
            expect(reference).toBeNull();
        });
    });
});

describe("concessionReadOnlyRepository.findAmendmentSource", () => {
    describe("success", () => {
        it("reports no contract value and no economic activities when the amendment states neither", async () => {
            // Arrange
            databaseClientMock.concession.findUnique.mockResolvedValue({
                contractValueEur: null,
                contractDurationMonths: null,
                mainCpvCode: null,
                additionalCpvCodes: [],
                worksVolume: null,
                investmentProgramAmountEur: null,
                minimumConcessionRemunerationEur: null,
                concessionPaymentsEur: null,
                concessionaireName: null,
                concessionaireRegistrationData: null,
                concessionaireNationality: null,
                services: [],
                economicActivities: null,
            });

            // Act
            const source =
                await concessionReadOnlyRepository.findAmendmentSource(
                    concessionId,
                );

            // Assert
            expect(source).toEqual(
                expect.objectContaining({
                    contractValueEur: null,
                    economicActivities: [],
                }),
            );
        });

        it("returns null when the concession does not exist", async () => {
            // Arrange
            databaseClientMock.concession.findUnique.mockResolvedValue(null);

            // Act
            const source =
                await concessionReadOnlyRepository.findAmendmentSource(
                    concessionId,
                );

            // Assert
            expect(source).toBeNull();
        });
    });
});

describe("concessionReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it.each([
            ["concessionName", "asc"],
            ["law", "desc"],
            ["status", "asc"],
            ["createdAt", "desc"],
        ] as const)(
            "orders the concessions by %s, breaking ties by id",
            async (sortBy, order) => {
                // Arrange
                const query = {
                    page: 1,
                    pageSize: 10,
                    sortBy,
                    order,
                    concedentOrganizationId,
                };

                // Act
                await concessionReadOnlyRepository.findAll(query);

                // Assert
                expect(
                    databaseClientMock.concession.findMany,
                ).toHaveBeenCalledWith(
                    expect.objectContaining({
                        orderBy: [{ [sortBy]: order }, { id: order }],
                    }),
                );
            },
        );

        it("orders the concessions newest first when no sort column is chosen", async () => {
            // Arrange
            const query = {
                page: 1,
                pageSize: 10,
                order: "asc" as const,
                concedentOrganizationId,
            };

            // Act
            await concessionReadOnlyRepository.findAll(query);

            // Assert
            expect(databaseClientMock.concession.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                }),
            );
        });
    });
});

describe("concessionReadOnlyRepository.findAllForPublicMap", () => {
    describe("success", () => {
        it("leaves out a concession with no place of performance to pin on the map", async () => {
            // Arrange
            databaseClientMock.concession.findMany.mockResolvedValue([
                {
                    id: concessionId,
                    publicationNumber: "BG-2026-000371",
                    concessionName: "Концесия",
                    geoLat: 42.5,
                    geoLng: 27.47,
                    placesOfPerformance: [],
                    status: "OPEN",
                    law: "ZK",
                    isAboveEuropeanThreshold: true,
                },
            ]);

            // Act
            const pins =
                await concessionReadOnlyRepository.findAllForPublicMap();

            // Assert
            expect(pins).toEqual([]);
        });

        it("pins a ЗК concession with its first place of performance as the primary site", async () => {
            // Arrange
            const primarySite = { settlement: "00151", municipality: "BGS04" };
            databaseClientMock.concession.findMany.mockResolvedValue([
                {
                    id: concessionId,
                    publicationNumber: "BG-2026-000371",
                    concessionName: "Концесия",
                    geoLat: 42.5,
                    geoLng: 27.47,
                    placesOfPerformance: [
                        { ...primarySite, nutsCode: "BG341" },
                        { settlement: "00014", municipality: "BGS01" },
                    ],
                    status: "OPEN",
                    law: "ZK",
                    isAboveEuropeanThreshold: true,
                },
            ]);

            // Act
            const pins =
                await concessionReadOnlyRepository.findAllForPublicMap();

            // Assert
            expect(pins).toEqual([
                {
                    id: concessionId,
                    publicationNumber: "BG-2026-000371",
                    concessionName: "Концесия",
                    geoLat: 42.5,
                    geoLng: 27.47,
                    primarySite,
                    status: "OPEN",
                    isAboveEuropeanThreshold: true,
                },
            ]);
        });

        it("pins a special-law concession by its coordinates alone although stale places remain", async () => {
            // Arrange
            databaseClientMock.concession.findMany.mockResolvedValue([
                {
                    id: concessionId,
                    publicationNumber: "BG-2026-000372",
                    concessionName: "Концесия за морски плаж",
                    geoLat: 42.5,
                    geoLng: 27.47,
                    placesOfPerformance: [
                        { settlement: "00151", municipality: "BGS04" },
                    ],
                    status: "OPEN",
                    law: "ZUCHK",
                    isAboveEuropeanThreshold: null,
                },
            ]);

            // Act
            const pins =
                await concessionReadOnlyRepository.findAllForPublicMap();

            // Assert
            expect(pins).toEqual([
                {
                    id: concessionId,
                    publicationNumber: "BG-2026-000372",
                    concessionName: "Концесия за морски плаж",
                    geoLat: 42.5,
                    geoLng: 27.47,
                    primarySite: null,
                    status: "OPEN",
                    isAboveEuropeanThreshold: null,
                },
            ]);
        });
    });
});

describe("concessionReadOnlyRepository.findAmendmentContext", () => {
    describe("success", () => {
        it("returns null when the concession does not exist", async () => {
            // Arrange
            databaseClientMock.concession.findUnique.mockResolvedValue(null);

            // Act
            const context =
                await concessionReadOnlyRepository.findAmendmentContext(
                    concessionId,
                );

            // Assert
            expect(context).toBeNull();
        });
    });
});
