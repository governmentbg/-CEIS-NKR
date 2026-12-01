import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

// The pre-amendment values and the count of already published amendment notices
// are the only two reads behind the whole §6/§7 change table, so they are stubbed
// and everything else under test is pure derivation.
vi.mock(
    "../../../concession/infrastructure/concession-read-only-repository",
    () => ({
        concessionReadOnlyRepository: {
            findAmendmentSource: vi.fn(),
            findProcedureReference: vi.fn(),
        },
    }),
);
vi.mock(
    "../../infrastructure/concession-publication-read-only-repository",
    () => ({
        concessionPublicationReadOnlyRepository: {
            countPublishedAmendmentNotices: vi.fn(),
        },
    }),
);

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { nutsCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import {
    answerKey,
    type PublicationFormAnswerKey,
} from "@/building-blocks/publication-forms-shared";
import { repeatableInstanceKey } from "@/building-blocks/publication-forms-shared/domain";
import * as coreContract from "@/modules/core/contract";
import {
    Concession,
    type ConcessionEconomicActivity,
    type ConcessionProps,
    type ConcessionService,
} from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import { concessionReadOnlyRepository } from "../../../concession/infrastructure/concession-read-only-repository";
import type { ConcessionAmendmentSourceView } from "../../../concession/infrastructure/models/concession-read-models";
import {
    concessionSubjectKindCodes,
    createConcessionBindingResolver,
    preloadConcessionBindingResolver,
} from "../../application/concession-binding-resolver";
import type { PublishedConcessionFormAnswers } from "../../application/get-published-concession-form-answers-history/get-published-concession-form-answers-history";
import * as answersHistory from "../../application/get-published-concession-form-answers-history/get-published-concession-form-answers-history";
import { zuchkPreviousPublicationFormKeys } from "../../application/zuchk-previous-publication-values";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import {
    zuchkBecomesSourceIds,
    zuchkDerivedChangeSourceIds,
    zuchkIdentificationSourceIds,
    zuchkPreviousPublicationSourceIdList,
} from "./zuchk-amendment-notice-source-ids";

const originalConcessionId = createUuid();
const seededSettlement = settlements.all[0];

const beachCleaning: ConcessionService = {
    key: "11111111-1111-7111-8111-111111111111",
    name: "Поддържане на морския плаж",
    cpvCode: "90600000",
    priceEur: 12_000,
};
const lifeguarding: ConcessionService = {
    key: "22222222-2222-7222-8222-222222222222",
    name: "Водноспасителна дейност",
    cpvCode: "75252000",
    priceEur: 48_000,
};
const equipmentRental: ConcessionService = {
    key: "33333333-3333-7333-8333-333333333333",
    name: "Отдаване под наем на плажни принадлежности",
    cpvCode: "98390000",
    priceEur: 6_500,
};

const cateringActivity: ConcessionEconomicActivity = {
    key: "44444444-4444-7444-8444-444444444444",
    description: "Заведение за бързо обслужване на плажа",
};
const parkingActivity: ConcessionEconomicActivity = {
    key: "55555555-5555-7555-8555-555555555555",
    description: "Платен паркинг в прилежащата територия",
};

const findAmendmentSourceMock = vi.mocked(
    concessionReadOnlyRepository.findAmendmentSource,
);
const countPublishedAmendmentNoticesMock = vi.mocked(
    concessionPublicationReadOnlyRepository.countPublishedAmendmentNotices,
);

// The pre-amendment state every case below diverges from, so each test states
// only the field it changed.
function buildOriginalSource(
    overrides: Partial<ConcessionAmendmentSourceView> = {},
): ConcessionAmendmentSourceView {
    return {
        contractValueEur: 1_000_000,
        contractDurationMonths: 120,
        mainCpvCode: "45233000",
        additionalCpvCodes: ["45233120", "71300000"],
        worksVolume: "Изграждане на подход към плажа, 240 кв. м",
        investmentProgramAmountEur: 250_000,
        minimumConcessionRemunerationEur: 40_000,
        concessionPaymentsEur: null,
        concessionaireName: "Морски плаж ЕООД",
        concessionaireRegistrationData: "ЕИК 123456789",
        concessionaireNationality: "BGR",
        services: [beachCleaning, lifeguarding],
        economicActivities: [cateringActivity],
        ...overrides,
    };
}

// The amendment as the register holds it: an isolated copy of a ЗК concession
// pointing back at the original, carrying the same values until a test changes
// one. ЗК is the law whose basic data derives the change table; a ЗУЧК
// amendment states it on the notice instead.
function buildAmendment(overrides: Partial<ConcessionProps> = {}): Concession {
    const source = buildOriginalSource();

    return new Concession({
        id: createUuid(),
        concedentOrganizationId: createUuid(),
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Procedure,
        status: ConcessionStatus.Draft,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: "2251-4/12.03.2026",
        concessionName: "Концесия за морски плаж „Офицерски“",
        isAboveEuropeanThreshold: null,
        isMigrated: false,
        basicDataEnrichedAt: null,
        legacyOjsNumber: null,
        estimatedValueBgn: null,
        investmentProgramAmountBgn: null,
        minimumConcessionRemunerationBgn: null,
        concessionPaymentsBgn: null,
        contractValueBgn: null,
        hasLegacyProcedureSubject: false,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: "A".repeat(60),
        objectShortDescription: "B".repeat(40),
        concessionTerritory: "Поземлен имот с площ 12 500 кв. м",
        placesOfPerformance: [
            {
                settlement: seededSettlement.id,
                municipality: seededSettlement.municipalityId,
                nutsCode: nutsCodes.all[0].id,
            },
        ],
        geoLat: 42.5,
        geoLng: 27.47,
        awardDecisionNumber: "РД-16-8",
        awardDecisionDate: new Date("2026-02-11T00:00:00.000Z"),
        awardedParticipantRank: null,
        awardedParticipantRankOtherExplanation: null,
        mainCpvCode: source.mainCpvCode,
        additionalCpvCodes: [...source.additionalCpvCodes],
        estimatedValueEur: 900_000,
        worksVolume: source.worksVolume,
        services: [...source.services],
        economicActivities: [...source.economicActivities],
        investmentProgramAmountEur: source.investmentProgramAmountEur,
        minimumConcessionRemunerationEur:
            source.minimumConcessionRemunerationEur,
        concessionPaymentsEur: source.concessionPaymentsEur,
        euFundedProject: null,
        euProjectInformation: null,
        concessionaireName: source.concessionaireName,
        concessionaireRegistrationData: source.concessionaireRegistrationData,
        concessionaireNationality: source.concessionaireNationality,
        concessionaireIsGroup: false,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur: source.contractValueEur,
        contractSignedOn: new Date("2026-03-10T00:00:00.000Z"),
        contractStartsOn: new Date("2026-04-01T00:00:00.000Z"),
        contractDurationMonths: source.contractDurationMonths,
        initialContractDurationMonths: null,
        terminatedOn: null,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        amendmentOfConcessionId: originalConcessionId,
        createdByUserId: createUuid(),
        updatedByUserId: createUuid(),
        createdAt: new Date("2026-03-01T00:00:00.000Z"),
        updatedAt: new Date("2026-03-01T00:00:00.000Z"),
        ...overrides,
    });
}

function resolveFor(
    amendment: Concession,
    sourceIds: readonly string[],
): Promise<Record<string, unknown>> {
    return createConcessionBindingResolver(amendment).resolve(sourceIds);
}

beforeEach(() => {
    findAmendmentSourceMock.mockReset();
    findAmendmentSourceMock.mockResolvedValue(buildOriginalSource());
    countPublishedAmendmentNoticesMock.mockReset();
    countPublishedAmendmentNoticesMock.mockResolvedValue(0);
});

describe("concession binding resolver: original.*", () => {
    describe("success", () => {
        it("answers the pre-amendment value of every field a §7 section reports", async () => {
            // Arrange
            const original = buildOriginalSource();
            findAmendmentSourceMock.mockResolvedValue(original);
            const amendment = buildAmendment({ contractValueEur: 2_000_000 });

            // Act
            const resolved = await resolveFor(amendment, [
                "original.contractValueEur",
                "original.contractDurationMonths",
                "original.mainCpvCode",
                "original.additionalCpvCodes",
                "original.worksVolume",
                "original.investmentProgramAmountEur",
                "original.minimumConcessionRemunerationEur",
                "original.concessionPaymentsEur",
                "original.concessionaireName",
                "original.concessionaireRegistrationData",
                "original.concessionaireNationality",
            ]);

            // Assert
            expect(resolved).toEqual({
                "original.contractValueEur": String(original.contractValueEur),
                "original.contractDurationMonths": String(
                    original.contractDurationMonths,
                ),
                "original.mainCpvCode": original.mainCpvCode,
                "original.additionalCpvCodes": [...original.additionalCpvCodes],
                "original.worksVolume": original.worksVolume,
                "original.investmentProgramAmountEur": String(
                    original.investmentProgramAmountEur,
                ),
                "original.minimumConcessionRemunerationEur": String(
                    original.minimumConcessionRemunerationEur,
                ),
                "original.concessionPaymentsEur": "",
                "original.concessionaireName": original.concessionaireName,
                "original.concessionaireRegistrationData":
                    original.concessionaireRegistrationData,
                "original.concessionaireNationality":
                    original.concessionaireNationality,
            });
            expect(findAmendmentSourceMock).toHaveBeenCalledWith(
                originalConcessionId,
            );
        });

        // «Било» reads the original while «става» reads the amendment, and on an
        // amendment notice the amendment *is* the concession — so the two halves
        // of a §7 pair come from two namespaces over one query each.
        it("pairs the pre-amendment value with the amendment's own", async () => {
            // Arrange
            const amendedValueEur = 2_000_000;
            const amendment = buildAmendment({
                contractValueEur: amendedValueEur,
            });

            // Act
            const resolved = await resolveFor(amendment, [
                "original.contractValueEur",
                "concession.contractValueEur",
            ]);

            // Assert
            expect(resolved).toEqual({
                "original.contractValueEur": "1000000",
                "concession.contractValueEur": String(amendedValueEur),
            });
        });

        it("answers the pre-amendment concessionaire fields empty when the original holds none", async () => {
            // Arrange
            findAmendmentSourceMock.mockResolvedValue(
                buildOriginalSource({
                    concessionaireName: null,
                    concessionaireRegistrationData: null,
                    concessionaireNationality: null,
                }),
            );
            const amendment = buildAmendment();

            // Act
            const resolved = await resolveFor(amendment, [
                "original.concessionaireName",
                "original.concessionaireRegistrationData",
                "original.concessionaireNationality",
            ]);

            // Assert
            expect(resolved).toEqual({
                "original.concessionaireName": "",
                "original.concessionaireRegistrationData": "",
                "original.concessionaireNationality": "",
            });
        });

        it("leaves the namespace unanswered for a concession that is not an amendment", async () => {
            // Arrange
            const concession = buildAmendment({
                amendmentOfConcessionId: null,
            });

            // Act
            const resolved = await resolveFor(concession, [
                "original.contractValueEur",
                "original.worksVolume",
                "original.additionalCpvCodes",
            ]);

            // Assert
            expect(resolved).toEqual({
                "original.contractValueEur": "",
                "original.worksVolume": "",
                "original.additionalCpvCodes": [],
            });
            expect(findAmendmentSourceMock).not.toHaveBeenCalled();
        });

        it("leaves the namespace unanswered when the original no longer resolves", async () => {
            // Arrange
            findAmendmentSourceMock.mockResolvedValue(null);
            const amendment = buildAmendment();

            // Act
            const resolved = await resolveFor(amendment, [
                "original.contractValueEur",
            ]);

            // Assert
            expect(resolved).toEqual({ "original.contractValueEur": "" });
        });

        it("reads neither the original nor the notice count unless a form declares one of the ids", async () => {
            // Arrange
            const amendment = buildAmendment();

            // Act
            await resolveFor(amendment, ["concession.concessionName"]);

            // Assert
            expect(findAmendmentSourceMock).not.toHaveBeenCalled();
            expect(countPublishedAmendmentNoticesMock).not.toHaveBeenCalled();
        });
    });
});

describe("concession binding resolver: amendmentChange.* toggles", () => {
    describe("success", () => {
        it("answers no for every change type when the amendment changed nothing", async () => {
            // Arrange
            const amendment = buildAmendment();
            const toggleIds = [
                "amendmentChange.concessionValue",
                "amendmentChange.concessionDuration",
                "amendmentChange.works",
                "amendmentChange.services",
                "amendmentChange.servicesReplacement",
                "amendmentChange.existingServicesChange",
                "amendmentChange.economicActivities",
                "amendmentChange.investmentProgram",
                "amendmentChange.minimumRemuneration",
                "amendmentChange.concessionPayments",
                "amendmentChange.concessionaire",
            ];

            // Act
            const resolved = await resolveFor(amendment, toggleIds);

            // Assert
            expect(resolved).toEqual(
                Object.fromEntries(toggleIds.map((id) => [id, "no"])),
            );
        });

        it.each([
            [
                "amendmentChange.concessionValue",
                { contractValueEur: 2_000_000 },
            ],
            [
                "amendmentChange.concessionDuration",
                { contractDurationMonths: 180 },
            ],
            ["amendmentChange.works", { worksVolume: "480 кв. м" }],
            [
                "amendmentChange.investmentProgram",
                { investmentProgramAmountEur: 400_000 },
            ],
            [
                "amendmentChange.minimumRemuneration",
                { minimumConcessionRemunerationEur: 55_000 },
            ],
            [
                "amendmentChange.concessionPayments",
                { concessionPaymentsEur: 10_000 },
            ],
            [
                "amendmentChange.concessionaire",
                { concessionaireName: "Плажове Черно море АД" },
            ],
        ] as const)(
            "answers yes for %s once the field differs",
            async (toggleId, change) => {
                // Arrange
                const amendment = buildAmendment(change);

                // Act
                const resolved = await resolveFor(amendment, [toggleId]);

                // Assert
                expect(resolved).toEqual({ [toggleId]: "yes" });
            },
        );

        it.each<readonly [string, Partial<ConcessionProps>]>([
            ["the main CPV code", { mainCpvCode: "45213000" }],
            [
                "an added additional CPV code",
                {
                    additionalCpvCodes: ["45233120", "71300000", "45112000"],
                },
            ],
            [
                "a removed additional CPV code",
                { additionalCpvCodes: ["45233120"] },
            ],
        ])(
            "answers yes for the works toggle when %s differs",
            async (_label, change) => {
                // Arrange
                const amendment = buildAmendment(change);

                // Act
                const resolved = await resolveFor(amendment, [
                    "amendmentChange.works",
                ]);

                // Assert
                expect(resolved).toEqual({ "amendmentChange.works": "yes" });
            },
        );

        it("answers yes for the services toggle when a row is added, removed or edited", async () => {
            // Arrange
            const amendments = [
                buildAmendment({
                    services: [beachCleaning, lifeguarding, equipmentRental],
                }),
                buildAmendment({ services: [beachCleaning] }),
                buildAmendment({
                    services: [
                        beachCleaning,
                        { ...lifeguarding, priceEur: 52_000 },
                    ],
                }),
            ];

            // Act
            const resolved = await Promise.all(
                amendments.map((amendment) =>
                    resolveFor(amendment, ["amendmentChange.services"]),
                ),
            );

            // Assert
            expect(resolved).toEqual([
                { "amendmentChange.services": "yes" },
                { "amendmentChange.services": "yes" },
                { "amendmentChange.services": "yes" },
            ]);
        });

        // §5.3.4 splits the services toggle in two: withdrawn or new rows are a
        // replacement, an edited row is a change to an existing service. Each
        // sub-toggle answers for its own half, so neither table opens over the
        // other's rows.
        it.each<readonly [string, Partial<ConcessionProps>, string, string]>([
            [
                "an added row",
                { services: [beachCleaning, lifeguarding, equipmentRental] },
                "yes",
                "no",
            ],
            ["a removed row", { services: [beachCleaning] }, "yes", "no"],
            [
                "an edited row",
                {
                    services: [
                        beachCleaning,
                        { ...lifeguarding, priceEur: 52_000 },
                    ],
                },
                "no",
                "yes",
            ],
        ])(
            "splits the services toggle into replacement and existing-service change for %s",
            async (_label, change, replacement, existingChange) => {
                // Arrange
                const amendment = buildAmendment(change);

                // Act
                const resolved = await resolveFor(amendment, [
                    "amendmentChange.servicesReplacement",
                    "amendmentChange.existingServicesChange",
                ]);

                // Assert
                expect(resolved).toEqual({
                    "amendmentChange.servicesReplacement": replacement,
                    "amendmentChange.existingServicesChange": existingChange,
                });
            },
        );

        it("answers yes for the economic-activities toggle once a row differs", async () => {
            // Arrange
            const amendment = buildAmendment({
                economicActivities: [cateringActivity, parkingActivity],
            });

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.economicActivities",
            ]);

            // Assert
            expect(resolved).toEqual({
                "amendmentChange.economicActivities": "yes",
            });
        });

        it("reorders without reporting a change, because rows pair by key rather than by position", async () => {
            // Arrange
            const amendment = buildAmendment({
                services: [lifeguarding, beachCleaning],
            });

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.services",
            ]);

            // Assert
            expect(resolved).toEqual({ "amendmentChange.services": "no" });
        });
    });
});

describe("concession binding resolver: amendmentChange.* change tables", () => {
    describe("success", () => {
        it("splits the service rows into withdrawn, new and changed", async () => {
            // Arrange
            const repricedLifeguarding = {
                ...lifeguarding,
                priceEur: 52_000,
            };
            findAmendmentSourceMock.mockResolvedValue(
                buildOriginalSource({
                    services: [beachCleaning, lifeguarding],
                }),
            );
            const amendment = buildAmendment({
                services: [repricedLifeguarding, equipmentRental],
            });

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.removedServiceNames",
                "amendmentChange.removedServiceCpvCodes",
                "amendmentChange.removedServicePrices",
                "amendmentChange.addedServiceNames",
                "amendmentChange.addedServiceCpvCodes",
                "amendmentChange.addedServicePrices",
                "amendmentChange.changedServicePreviousNames",
                "amendmentChange.changedServicePreviousPrices",
                "amendmentChange.changedServiceNewNames",
                "amendmentChange.changedServiceNewPrices",
            ]);

            // Assert
            expect(resolved).toEqual({
                "amendmentChange.removedServiceNames": [beachCleaning.name],
                "amendmentChange.removedServiceCpvCodes": [
                    beachCleaning.cpvCode,
                ],
                "amendmentChange.removedServicePrices": [
                    String(beachCleaning.priceEur),
                ],
                "amendmentChange.addedServiceNames": [equipmentRental.name],
                "amendmentChange.addedServiceCpvCodes": [
                    equipmentRental.cpvCode,
                ],
                "amendmentChange.addedServicePrices": [
                    String(equipmentRental.priceEur),
                ],
                "amendmentChange.changedServicePreviousNames": [
                    lifeguarding.name,
                ],
                "amendmentChange.changedServicePreviousPrices": [
                    String(lifeguarding.priceEur),
                ],
                "amendmentChange.changedServiceNewNames": [
                    repricedLifeguarding.name,
                ],
                "amendmentChange.changedServiceNewPrices": [
                    String(repricedLifeguarding.priceEur),
                ],
            });
        });

        // The load-bearing property of the whole change table: a row inserted
        // before an edited one must not shift the pair, or the notice publishes
        // one row's «било» against another row's «става».
        it("keeps a changed pair aligned when a row is inserted ahead of it", async () => {
            // Arrange
            const renamedLifeguarding = {
                ...lifeguarding,
                name: "Водноспасителна дейност и охрана",
            };
            findAmendmentSourceMock.mockResolvedValue(
                buildOriginalSource({
                    services: [beachCleaning, lifeguarding],
                }),
            );
            const amendment = buildAmendment({
                services: [equipmentRental, beachCleaning, renamedLifeguarding],
            });

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.changedServicePreviousNames",
                "amendmentChange.changedServiceNewNames",
                "amendmentChange.addedServiceNames",
                "amendmentChange.removedServiceNames",
            ]);

            // Assert
            expect(resolved).toEqual({
                "amendmentChange.changedServicePreviousNames": [
                    lifeguarding.name,
                ],
                "amendmentChange.changedServiceNewNames": [
                    renamedLifeguarding.name,
                ],
                "amendmentChange.addedServiceNames": [equipmentRental.name],
                "amendmentChange.removedServiceNames": [],
            });
        });

        it("never yields a blank item, so a bound column cannot shift under its neighbour", async () => {
            // Arrange
            const freeService = {
                ...equipmentRental,
                priceEur: 0,
            };
            findAmendmentSourceMock.mockResolvedValue(
                buildOriginalSource({ services: [] }),
            );
            const amendment = buildAmendment({ services: [freeService] });

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.addedServiceNames",
                "amendmentChange.addedServiceCpvCodes",
                "amendmentChange.addedServicePrices",
            ]);

            // Assert
            expect(resolved).toEqual({
                "amendmentChange.addedServiceNames": [freeService.name],
                "amendmentChange.addedServiceCpvCodes": [freeService.cpvCode],
                "amendmentChange.addedServicePrices": ["0"],
            });
        });

        it("splits the economic-activity rows into withdrawn, new and changed", async () => {
            // Arrange
            const rewordedCatering = {
                ...cateringActivity,
                description: "Заведение за хранене на плажа",
            };
            findAmendmentSourceMock.mockResolvedValue(
                buildOriginalSource({
                    economicActivities: [cateringActivity, parkingActivity],
                }),
            );
            const amendment = buildAmendment({
                economicActivities: [rewordedCatering],
            });

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.removedEconomicActivities",
                "amendmentChange.addedEconomicActivities",
                "amendmentChange.changedEconomicActivitiesPrevious",
                "amendmentChange.changedEconomicActivitiesNew",
            ]);

            // Assert
            expect(resolved).toEqual({
                "amendmentChange.removedEconomicActivities": [
                    parkingActivity.description,
                ],
                "amendmentChange.addedEconomicActivities": [],
                "amendmentChange.changedEconomicActivitiesPrevious": [
                    cateringActivity.description,
                ],
                "amendmentChange.changedEconomicActivitiesNew": [
                    rewordedCatering.description,
                ],
            });
        });
    });
});

describe("concession binding resolver: amendmentChange.sequenceTypeCode", () => {
    describe("success", () => {
        it("classifies the first amendment of a concession as first", async () => {
            // Arrange
            countPublishedAmendmentNoticesMock.mockResolvedValue(0);
            const amendment = buildAmendment();

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.sequenceTypeCode",
            ]);

            // Assert
            expect(resolved).toEqual({
                "amendmentChange.sequenceTypeCode": "first",
            });
            expect(countPublishedAmendmentNoticesMock).toHaveBeenCalledWith(
                originalConcessionId,
            );
        });

        it("classifies an amendment that follows a published one as subsequent", async () => {
            // Arrange
            countPublishedAmendmentNoticesMock.mockResolvedValue(2);
            const amendment = buildAmendment();

            // Act
            const resolved = await resolveFor(amendment, [
                "amendmentChange.sequenceTypeCode",
            ]);

            // Assert
            expect(resolved).toEqual({
                "amendmentChange.sequenceTypeCode": "subsequent",
            });
        });
    });
});

describe("concessionSubjectKindCodes", () => {
    describe("success", () => {
        it("names an option for every subject kind the register can hold", () => {
            // Act
            const mapped = Object.keys(concessionSubjectKindCodes).sort();

            // Assert
            expect(mapped).toEqual(Object.values(ConcessionSubjectType).sort());
        });

        it("resolves the concession's own subject kind as the §4.1 option value", async () => {
            // Arrange
            const amendment = buildAmendment();

            // Act
            const resolved = await resolveFor(amendment, [
                "concession.concessionSubjectKindCode",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.concessionSubjectKindCode": "services",
            });
        });
    });
});

// A ЗУЧК amendment copy: the notice states what becomes and which sections
// changed, so only what the earlier notices stated is bound
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
function buildZuchkAmendment(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return buildAmendment({
        law: ConcessionLaw.Zuchk,
        origin: ConcessionOrigin.SpecialLaw,
        concessionSubjectType: ConcessionSubjectType.SeaBeach,
        ...overrides,
    });
}

function buildPublishedNotice(
    formKey: string,
    values: Record<PublicationFormAnswerKey, string>,
    repeatableInstances: Record<string, number> = {},
): PublishedConcessionFormAnswers {
    return {
        formKey,
        publishedAt: new Date("2026-05-01T00:00:00.000Z"),
        answers: {
            formKey,
            providerVersion: "v1",
            values,
            repeatableInstances,
        },
    };
}

// The award notice states the value, the decision and the description; the
// newer amendment notice states a changed value and the identification it
// published under, CPV and EU funding included.
const awardedValueEur = "1100000";
const amendedValueEur = "1800000";
const awardDurationMonths = "120";
const awardMinimumRemunerationEur = "41000";
const publishedAwardDecisionNumber = "РД-02-15";
const publishedAwardDecisionDate = "2026-01-20";
const publishedSubjectShortDescription = "Д".repeat(60);
const publishedMainCpvCode = "98351000";
const publishedAdditionalCpvCode = "92610000";
const zuchkAwardNotice = buildPublishedNotice(
    "bg:zuchk-concession-award-notice",
    {
        [answerKey("concessionValueInfo.awardedValueEurExclVat")]:
            awardedValueEur,
        [answerKey("concessionDuration.baseDurationMonths")]:
            awardDurationMonths,
        [answerKey("concessionRemuneration.minimumAnnualAmountEurExclVat")]:
            awardMinimumRemunerationEur,
        [answerKey("awardDecision.number")]: "РД-01-01",
        [answerKey("awardDecision.date")]: "2025-12-01",
        [answerKey("concessionSubject.shortDescription")]: "Е".repeat(60),
    },
);
const zuchkAmendmentNotice = buildPublishedNotice(
    "bg:concession-amendment-notice",
    {
        [answerKey("changes.concessionValue")]: "yes",
        [answerKey("change.concessionValue.new")]: amendedValueEur,
        [answerKey("changes.concessionDuration")]: "no",
        [answerKey("change.concessionDuration.new")]: "999",
        [answerKey("awardDecision.number")]: publishedAwardDecisionNumber,
        [answerKey("awardDecision.date")]: publishedAwardDecisionDate,
        [answerKey("concessionSubject.shortDescription")]:
            publishedSubjectShortDescription,
        [answerKey("concessionSubject.mainCpvCode")]: publishedMainCpvCode,
        [answerKey("concessionSubject.additionalCpvCodes.code", "0.0")]:
            publishedAdditionalCpvCode,
        [answerKey("euFundedProject")]: "no",
    },
    {
        [repeatableInstanceKey("concessionSubject.additionalCpvCodes", "0")]: 1,
    },
);

describe("createConcessionBindingResolver for a ЗУЧК amendment", () => {
    let historyMock: MockInstance<
        typeof answersHistory.getPublishedConcessionFormAnswersHistory
    >;

    beforeEach(() => {
        historyMock = vi
            .spyOn(answersHistory, "getPublishedConcessionFormAnswersHistory")
            .mockResolvedValue([zuchkAmendmentNotice, zuchkAwardNotice]);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("unbinds the identification, what becomes, the object's NUTS code and every derived change but the sequence, and tolerates blank previous values", () => {
            // Act
            const resolver = createConcessionBindingResolver(
                buildZuchkAmendment(),
            );

            // Assert
            expect([...(resolver.unboundSourceIds ?? [])].sort()).toEqual(
                [
                    ...zuchkIdentificationSourceIds,
                    ...zuchkBecomesSourceIds,
                    "concession.objectNutsCode",
                    ...zuchkDerivedChangeSourceIds,
                ].sort(),
            );
            expect(
                resolver.unboundSourceIds?.has(
                    "amendmentChange.sequenceTypeCode",
                ),
            ).toBe(false);
            expect([...(resolver.blankTolerantSourceIds ?? [])].sort()).toEqual(
                [...zuchkPreviousPublicationSourceIdList].sort(),
            );
        });

        it("answers «било» from the original's published notices rather than the columns", async () => {
            // Arrange
            const amendment = buildZuchkAmendment();

            // Act
            const resolved = await resolveFor(amendment, [
                "original.contractValueEur",
                "original.contractDurationMonths",
                "original.minimumConcessionRemunerationEur",
                "original.mainCpvCode",
                "original.additionalCpvCodes",
                "original.worksVolume",
            ]);

            // Assert
            expect(resolved).toEqual({
                "original.contractValueEur": amendedValueEur,
                "original.contractDurationMonths": awardDurationMonths,
                "original.minimumConcessionRemunerationEur":
                    awardMinimumRemunerationEur,
                "original.mainCpvCode": publishedMainCpvCode,
                "original.additionalCpvCodes": [publishedAdditionalCpvCode],
                "original.worksVolume": "",
            });
            expect(historyMock).toHaveBeenCalledWith(
                originalConcessionId,
                zuchkPreviousPublicationFormKeys,
            );
        });

        it("answers the previous values blank, not from the hidden columns, when the original published nothing", async () => {
            // Arrange
            historyMock.mockResolvedValue([]);
            const amendment = buildZuchkAmendment();

            // Act
            const resolved = await resolveFor(amendment, [
                "original.contractValueEur",
                "original.mainCpvCode",
                "original.additionalCpvCodes",
            ]);

            // Assert
            expect(resolved).toEqual({
                "original.contractValueEur": "",
                "original.mainCpvCode": "",
                "original.additionalCpvCodes": [],
            });
        });

        it("reads no published notice unless a form declares a previous-publication source", async () => {
            // Arrange
            const amendment = buildZuchkAmendment();

            // Act
            await resolveFor(amendment, [
                "concession.concessionName",
                "amendmentChange.sequenceTypeCode",
            ]);

            // Assert
            expect(historyMock).not.toHaveBeenCalled();
        });
    });
});

describe("preloadConcessionBindingResolver", () => {
    beforeEach(() => {
        vi.spyOn(
            answersHistory,
            "getPublishedConcessionFormAnswersHistory",
        ).mockResolvedValue([zuchkAmendmentNotice, zuchkAwardNotice]);
        vi.spyOn(
            coreContract,
            "getConcedentOrganizationNameAndType",
        ).mockResolvedValue(null);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("carries a ЗУЧК amendment's unbound and blank-tolerant sources with the previous values preloaded", async () => {
            // Arrange
            const amendment = buildZuchkAmendment();
            const onDemand = createConcessionBindingResolver(amendment);

            // Act
            const preloaded = await preloadConcessionBindingResolver(amendment);

            // Assert
            expect(preloaded.unboundSourceIds).toEqual(
                onDemand.unboundSourceIds,
            );
            expect(preloaded.blankTolerantSourceIds).toEqual(
                onDemand.blankTolerantSourceIds,
            );
            expect(
                await preloaded.resolve(["original.contractValueEur"]),
            ).toEqual({ "original.contractValueEur": amendedValueEur });
        });

        it("carries neither set for a ЗК amendment", async () => {
            // Arrange
            const amendment = buildAmendment();

            // Act
            const preloaded = await preloadConcessionBindingResolver(amendment);

            // Assert
            expect(preloaded.unboundSourceIds).toBeUndefined();
            expect(preloaded.blankTolerantSourceIds).toBeUndefined();
        });
    });
});
