import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { failureKind, pathMatches } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { AwardedParticipantRank } from "../../domain/awarded-participant-rank";
import {
    Concession,
    type ConcessionProps,
    type ConcessionSubjectInput,
    type ConcessionUpdateBasicDataInput,
    type CreateConcessionFromProcedureInput,
} from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";

const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const jointConcedentOrganizationIds = [
    "22222222-2222-7222-8222-222222222222",
    "33333333-3333-7333-8333-333333333333",
];
const jointConcedents = jointConcedentOrganizationIds.map(
    (organizationId, index) => ({
        organizationId,
        concedentName: `Министър на партньор ${index + 1}`,
    }),
);
const procedureId = "33333333-3333-7333-8333-333333333333";
const originalConcessionId = "44444444-4444-7444-8444-444444444444";

const seededSettlement = settlements.all[0];
const placeOfPerformance = {
    settlement: seededSettlement.id,
    municipality: seededSettlement.municipalityId,
    nutsCode: nutsCodes.all[0].id,
};

const concessionName = "Концесия за морски плаж Централен";
const subjectShortDescription =
    "Предоставяне на концесия за услуга върху морски плаж, включително поддържане и охрана.";
const objectShortDescription =
    "Морски плаж с прилежаща територия и достъп до брега.";
const concessionTerritory = "Поземлен имот с площ 12 500 кв. м";
const businessActivities = ["Морски развлекателни услуги и водни атракции"];
const concessionaireName = "Морски плажове ЕООД";
const concessionaireRegistrationData = "ЕИК 205123456";
const concessionaireNationality = "BGR";
const contractValueEur = 1_250_000.5;
const contractSignedOn = new Date("2026-03-10T00:00:00.000Z");
const contractStartsOn = new Date("2026-04-01T00:00:00.000Z");
const contractDurationMonths = 120;

// The facts every law's award notice declares mandatory and binds, so they are
// part of the publishable set rather than of a per-law fixture.
const awardDecisionNumber = "РД-02-14-1120";
const awardDecisionDate = new Date("2026-02-20T00:00:00.000Z");
const estimatedValueEur = 1_400_000;
const economicActivities = [
    {
        key: "019ee082-1de6-7000-a92b-01af505a2bb7",
        description: "Извършване на търговска дейност с обекта на концесията",
    },
];

const publishedAt = new Date("2026-07-11T09:00:00.000Z");
const terminatedOn = new Date("2026-09-30T00:00:00.000Z");
const sequence = 371;
const appliedAt = new Date("2026-11-24T08:00:00.000Z");

function buildConcessionProps(
    overrides: Partial<ConcessionProps> = {},
): ConcessionProps {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        concedentOrganizationId,
        law: ConcessionLaw.Zuchk,
        origin:
            overrides.law === ConcessionLaw.Zk
                ? ConcessionOrigin.Procedure
                : ConcessionOrigin.SpecialLaw,
        status: ConcessionStatus.Draft,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName,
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
        concessionSubjectType: ConcessionSubjectType.SeaBeach,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: null,
        placesOfPerformance: [],
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: null,
        awardedParticipantRankOtherExplanation: null,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        worksVolume: null,
        services: [],
        economicActivities: [],
        investmentProgramAmountEur: null,
        minimumConcessionRemunerationEur: null,
        concessionPaymentsEur: null,
        euFundedProject: null,
        euProjectInformation: null,
        objectShortDescription: null,
        concessionTerritory: null,
        geoLat: null,
        geoLng: null,
        concessionaireName: null,
        concessionaireRegistrationData: null,
        concessionaireNationality: null,
        concessionaireIsGroup: null,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        initialContractDurationMonths: null,
        terminatedOn: null,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        amendmentOfConcessionId: null,
        ...overrides,
    };
}

function buildPublishableProps(
    overrides: Partial<ConcessionProps> = {},
): ConcessionProps {
    return buildConcessionProps({
        subjectShortDescription,
        objectShortDescription,
        concessionTerritory,
        placesOfPerformance: [placeOfPerformance],
        geoLat: 42.5,
        geoLng: 27.47,
        awardDecisionNumber,
        awardDecisionDate,
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        mainCpvCode: cpvCodes.all[0].id,
        estimatedValueEur,
        economicActivities,
        euFundedProject: false,
        concessionaireName,
        concessionaireRegistrationData,
        concessionaireNationality,
        concessionaireIsGroup: false,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur,
        contractSignedOn,
        contractStartsOn,
        contractDurationMonths,
        ...overrides,
    });
}

// A concession waiting for its award notice to be published, which is the only
// state the Lot ID is minted from.
function buildPendingPublicationConcession(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession(
        buildPublishableProps({
            status: ConcessionStatus.PendingPublication,
            ...overrides,
        }),
    );
}

// A concession in force: the notice is out and the contract is running, which
// is the only state a termination can start from.
function buildOpenConcession(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession(
        buildPublishableProps({
            status: ConcessionStatus.Open,
            ...overrides,
        }),
    );
}

function buildProcedureSeed(
    overrides: Partial<CreateConcessionFromProcedureInput> = {},
): CreateConcessionFromProcedureInput {
    return {
        concedentOrganizationId,
        procedureId,
        procedurePublicationNumber: "1127-371/11.07.2025",
        concessionName,
        isAboveEuropeanThreshold: true,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: ["BUSINESS"],
        subjectShortDescription,
        objectShortDescription,
        concessionTerritory,
        placesOfPerformance: [placeOfPerformance],
        businessActivities,
        geoLat: 42.5,
        geoLng: 27.47,
        awardDecisionNumber: "РД-16-8",
        awardDecisionDate: new Date("2026-02-11T00:00:00.000Z"),
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: 1_000_000,
        services: [],
        euFundedProject: false,
        euProjectInformation: null,
        concessionaireName,
        concessionaireRegistrationData,
        concessionaireNationality,
        concessionaireIsGroup: false,
        concessionaireGroupMembers: [],
        concessionaireGroupRepresentative: null,
        contractValueEur,
        contractDurationMonths,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        ...overrides,
    };
}

function buildBasicDataInput(
    overrides: Partial<ConcessionUpdateBasicDataInput> = {},
): ConcessionUpdateBasicDataInput {
    return {
        contractValueEur,
        contractSignedOn,
        contractStartsOn,
        contractDurationMonths,
        concessionName,
        concedentName: "Кмет на община Тестово",
        jointConcedentNames: [],
        subjectShortDescription,
        objectShortDescription,
        concessionTerritory,
        placesOfPerformance: [placeOfPerformance],
        geoLat: 42.5,
        geoLng: 27.47,
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: null,
        awardedParticipantRankOtherExplanation: null,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        worksVolume: null,
        services: [],
        economicActivities: [],
        investmentProgramAmountEur: null,
        minimumConcessionRemunerationEur: null,
        concessionPaymentsEur: null,
        euFundedProject: null,
        euProjectInformation: null,
        concessionaireName,
        concessionaireRegistrationData,
        concessionaireNationality,
        concessionaireIsGroup: false,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        ...overrides,
    };
}

function zk(
    overrides: Partial<ConcessionProps> = {},
): Partial<ConcessionProps> {
    return {
        law: ConcessionLaw.Zk,
        procedureId,
        isAboveEuropeanThreshold: false,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: ["business"],
        ...overrides,
    };
}

const specialLaws = [
    [ConcessionLaw.Zuchk, ConcessionSubjectType.SeaBeach],
    [ConcessionLaw.Zpb, ConcessionSubjectType.UndergroundResources],
    [ConcessionLaw.Zv, ConcessionSubjectType.MineralWater],
] as const;

describe("Concession.createFromProcedure", () => {
    describe("success", () => {
        it("carries no BGN original of any amount", () => {
            // Arrange
            const seed = buildProcedureSeed();

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            const { concession } = result.value;
            expect(concession.estimatedValueBgn).toBeNull();
            expect(concession.investmentProgramAmountBgn).toBeNull();
            expect(concession.minimumConcessionRemunerationBgn).toBeNull();
            expect(concession.concessionPaymentsBgn).toBeNull();
            expect(concession.contractValueBgn).toBeNull();
        });

        it("sets ЗК, carries the procedure's threshold and copies the joint concedents, the concessionaire and the value", () => {
            // Arrange
            const seed = buildProcedureSeed({
                jointConcedents,
                concessionaireIsGroup: true,
                concessionaireGroupMembers: [
                    { name: "Партньор ЕООД", registrationData: "ЕИК 111" },
                ],
                concessionaireGroupRepresentative: concessionaireName,
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            const { concession } = result.value;
            expect(concession.law).toBe(ConcessionLaw.Zk);
            expect(concession.status).toBe(ConcessionStatus.Draft);
            expect(concession.procedureId).toBe(procedureId);
            expect(concession.procedurePublicationNumber).toBe(
                seed.procedurePublicationNumber,
            );
            expect(concession.isAboveEuropeanThreshold).toBe(true);
            expect(concession.isZkConcession).toBe(true);
            expect(concession.isAmendment).toBe(false);
            expect(concession.jointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(concession.isJointConcession).toBe(true);
            expect(concession.concessionaireName).toBe(concessionaireName);
            expect(concession.concessionaireRegistrationData).toBe(
                concessionaireRegistrationData,
            );
            expect(concession.concessionaireGroupMembers).toEqual(
                seed.concessionaireGroupMembers,
            );
            expect(concession.concessionaireGroupRepresentative).toBe(
                concessionaireName,
            );
            expect(concession.contractValueEur).toBe(contractValueEur);
            expect(concession.contractDurationMonths).toBe(
                contractDurationMonths,
            );
            expect(concession.publicationNumber).toBeNull();
        });

        it("copies the procedure's subject and never leaves it to be chosen", () => {
            // Arrange
            const constructionSubTypes = ["new_build"];
            const seed = buildProcedureSeed({
                concessionSubjectType: ConcessionSubjectType.Construction,
                constructionSubTypes,
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            const { concession } = result.value;
            expect(concession.hasLegacyProcedureSubject).toBe(false);
            expect(concession.isSubjectChosen).toBe(false);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Construction,
            );
            expect(concession.constructionSubTypes).toEqual(
                constructionSubTypes,
            );
        });

        it("records new data, never migrated, and takes the procedure's awarded participant", () => {
            // Arrange
            const awardedParticipantRank = AwardedParticipantRank.SecondRanked;
            const seed = buildProcedureSeed({ awardedParticipantRank });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            const { concession } = result.value;
            expect(concession.isMigrated).toBe(false);
            expect(concession.isSubjectChosen).toBe(false);
            expect(concession.awardedParticipantRank).toBe(
                awardedParticipantRank,
            );
            expect(
                concession.awardedParticipantRankOtherExplanation,
            ).toBeNull();
        });

        it("copies the procedure's subject rather than deriving one", () => {
            // Arrange
            const seed = buildProcedureSeed({
                concessionSubjectType: ConcessionSubjectType.Construction,
                constructionSubTypes: ["TRANSPORT"],
                servicesSubTypes: [],
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Construction,
            );
            expect(result.value.concession.constructionSubTypes).toEqual([
                "TRANSPORT",
            ]);
        });

        it("copies an EU-funded answer together with its project text", () => {
            // Arrange
            const euProjectInformation =
                "Проект BG16RFOP001-1.001 по ОП „Региони в растеж“";
            const seed = buildProcedureSeed({
                euFundedProject: true,
                euProjectInformation,
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.euFundedProject).toBe(true);
            expect(result.value.concession.euProjectInformation).toBe(
                euProjectInformation,
            );
        });

        it("drops the project text when the procedure did not answer that it is EU-funded", () => {
            // Arrange
            const seed = buildProcedureSeed({
                euFundedProject: false,
                euProjectInformation: "Текст, останал под отговор „не“",
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.euFundedProject).toBe(false);
            expect(result.value.concession.euProjectInformation).toBeNull();
        });

        it("seeds the economic activities list with the procedure's business activities as its one entry", () => {
            // Arrange
            const seed = buildProcedureSeed({ businessActivities });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.economicActivities).toEqual([
                {
                    key: expect.any(String),
                    description: businessActivities[0],
                },
            ]);
        });

        it("leaves the economic activities list empty when the procedure has no business activities", () => {
            // Arrange
            const seed = buildProcedureSeed({ businessActivities: [] });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.economicActivities).toEqual([]);
        });

        it("copies the procedure's services as stated, each under a fresh key", () => {
            // Arrange
            const parking = {
                name: "Паркиране",
                cpvCode: cpvCodes.all[0].id,
                priceEur: 100,
            };
            const cleaning = {
                name: "Почистване",
                cpvCode: cpvCodes.all[1].id,
                priceEur: 250.5,
            };
            const seed = buildProcedureSeed({ services: [parking, cleaning] });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            const { services } = result.value.concession;
            expect(services).toEqual([
                { key: expect.any(String), ...parking },
                { key: expect.any(String), ...cleaning },
            ]);
            expect(services[0].key).not.toBe(services[1].key);
        });

        it("copies a service the concession's own validation would reject unchanged, for the first basic-data save to report", () => {
            // Arrange
            const service = {
                name: "Паркиране",
                cpvCode: cpvCodes.all[0].id,
                priceEur: 1_234.567,
            };
            const seed = buildProcedureSeed({ services: [service] });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.services).toEqual([
                { key: expect.any(String), ...service },
            ]);
        });

        it("accepts a concession name over TED's limit but within the general one below the EU threshold", () => {
            // Arrange
            const seed = buildProcedureSeed({
                isAboveEuropeanThreshold: false,
                concessionName: "x".repeat(StringType.Text400 + 1),
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a concession name shorter than the minimum", () => {
            // Arrange
            const tooShortName = "Кратко";

            // Act
            const result = Concession.createFromProcedure(
                buildProcedureSeed({ concessionName: tooShortName }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });

        it("rejects a concession name exceeding TED's shorter limit above the EU threshold", () => {
            // Arrange
            const seed = buildProcedureSeed({
                isAboveEuropeanThreshold: true,
                concessionName: "x".repeat(StringType.Text400 + 1),
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });
    });
});

describe("Concession.create", () => {
    describe("success", () => {
        it("derives the subject from the law and leaves the threshold and joint concedents unset", () => {
            // Arrange
            const law = ConcessionLaw.Zpb;

            // Act
            const result = Concession.create({
                concedentOrganizationId,
                law,
                concessionName,
                concedentName: "Кмет на община Тестово",
                concedentType: ConcedentType.State,
            });

            // Assert
            expectSuccessResult(result);
            const { concession } = result.value;
            expect(concession.law).toBe(law);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.UndergroundResources,
            );
            expect(concession.isAboveEuropeanThreshold).toBeNull();
            expect(concession.procedureId).toBeNull();
            expect(concession.isZkConcession).toBe(false);
            expect(concession.isAmendment).toBe(false);
            expect(concession.jointConcedentOrganizationIds).toEqual([]);
            expect(concession.isJointConcession).toBe(false);
        });

        it.each([
            { concedentType: ConcedentType.State, law: ConcessionLaw.Zuchk },
            { concedentType: ConcedentType.State, law: ConcessionLaw.Zpb },
            { concedentType: ConcedentType.State, law: ConcessionLaw.Zv },
            { concedentType: ConcedentType.Municipal, law: ConcessionLaw.Zv },
        ])(
            "creates a $law concession for a $concedentType concedent",
            ({ concedentType, law }) => {
                // Act
                const result = Concession.create({
                    concedentOrganizationId,
                    law,
                    concessionName,
                    concedentName: "Кмет на община Тестово",
                    concedentType,
                });

                // Assert
                expectSuccessResult(result);
                expect(result.value.concession.law).toBe(law);
            },
        );
    });

    describe("failure", () => {
        it("rejects ЗК, which only a completed procedure can produce", () => {
            // Act
            const result = Concession.create({
                concedentOrganizationId,
                law: ConcessionLaw.Zk as never,
                concessionName,
                concedentName: "Кмет на община Тестово",
                concedentType: ConcedentType.State,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it.each([{ law: ConcessionLaw.Zuchk }, { law: ConcessionLaw.Zpb }])(
            "rejects a $law concession for a municipal concedent",
            ({ law }) => {
                // Act
                const result = Concession.create({
                    concedentOrganizationId,
                    law,
                    concessionName,
                    concedentName: "Кмет на община Тестово",
                    concedentType: ConcedentType.Municipal,
                });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.concessions.errors
                        .manualCreationLawUnavailableForMunicipalConcedent,
                );
            },
        );

        it("rejects a concession name shorter than the minimum when created by hand", () => {
            // Arrange
            const tooShortName = "Кратко";

            // Act
            const result = Concession.create({
                concedentOrganizationId,
                law: ConcessionLaw.Zpb,
                concessionName: tooShortName,
                concedentName: "Кмет на община Тестово",
                concedentType: ConcedentType.State,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });
    });
});

describe("Concession.contractEndsOn", () => {
    describe("success", () => {
        it("returns the start date shifted by the contract's duration", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    contractStartsOn: new Date("2026-04-01T00:00:00.000Z"),
                    contractDurationMonths: 18,
                }),
            );

            // Act
            const endsOn = concession.contractEndsOn;

            // Assert
            expect(endsOn?.toISOString()).toBe("2027-10-01T00:00:00.000Z");
        });

        it("clamps a start day the target month does not have", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    contractStartsOn: new Date("2026-01-31T00:00:00.000Z"),
                    contractDurationMonths: 1,
                }),
            );

            // Act
            const endsOn = concession.contractEndsOn;

            // Assert
            expect(endsOn?.toISOString()).toBe("2026-02-28T00:00:00.000Z");
        });

        it("returns null when the start date is missing", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    contractStartsOn: null,
                    contractDurationMonths,
                }),
            );

            // Act & Assert
            expect(concession.contractEndsOn).toBeNull();
        });

        it("returns null when the duration is missing", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    contractStartsOn,
                    contractDurationMonths: null,
                }),
            );

            // Act & Assert
            expect(concession.contractEndsOn).toBeNull();
        });
    });
});

describe("Concession.isAwaitingEnrichment", () => {
    describe("success", () => {
        it("returns true for a migrated open concession not yet enriched", () => {
            // Arrange
            const concession = buildOpenConcession({
                isMigrated: true,
                basicDataEnrichedAt: null,
            });

            // Act
            const isAwaitingEnrichment = concession.isAwaitingEnrichment;

            // Assert
            expect(isAwaitingEnrichment).toBe(true);
        });

        it.each([
            ConcessionStatus.Draft,
            ConcessionStatus.PendingPublication,
            ConcessionStatus.Terminated,
            ConcessionStatus.Deleted,
        ])(
            "returns false for a migrated %s concession not yet enriched",
            (status) => {
                // Arrange
                const concession = new Concession(
                    buildConcessionProps({
                        status,
                        isMigrated: true,
                        basicDataEnrichedAt: null,
                    }),
                );

                // Act
                const isAwaitingEnrichment = concession.isAwaitingEnrichment;

                // Assert
                expect(isAwaitingEnrichment).toBe(false);
            },
        );

        it("returns false for a migrated open concession already enriched", () => {
            // Arrange
            const concession = buildOpenConcession({
                isMigrated: true,
                basicDataEnrichedAt: new Date("2026-10-19T08:00:00.000Z"),
            });

            // Act
            const isAwaitingEnrichment = concession.isAwaitingEnrichment;

            // Assert
            expect(isAwaitingEnrichment).toBe(false);
        });

        it("returns false for an open concession created in the registry", () => {
            // Arrange
            const concession = buildOpenConcession({
                isMigrated: false,
                basicDataEnrichedAt: null,
            });

            // Act
            const isAwaitingEnrichment = concession.isAwaitingEnrichment;

            // Assert
            expect(isAwaitingEnrichment).toBe(false);
        });
    });
});

describe("Concession.open", () => {
    describe("success", () => {
        it("mints a state ЗК works concession's Lot ID above the threshold", () => {
            // Arrange
            const concession = buildPendingPublicationConcession({
                law: ConcessionLaw.Zk,
                procedureId,
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Construction,
                constructionSubTypes: ["TRANSPORT"],
            });

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence,
                publishedAt,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.publicationNumber).toBe("2118-371/11.07.2026");
            expect(concession.status).toBe(ConcessionStatus.Open);
        });

        it("mints a municipal ЗК services concession's Lot ID below the threshold", () => {
            // Arrange
            const concession = buildPendingPublicationConcession({
                law: ConcessionLaw.Zk,
                procedureId,
                isAboveEuropeanThreshold: false,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: ["BUSINESS"],
            });

            // Act
            const result = concession.open({
                concedentType: "municipal",
                sequence,
                publishedAt,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.publicationNumber).toBe("2227-371/11.07.2026");
        });

        it("mints a joint ЗК concession's Lot ID with the joint grantor digit", () => {
            // Arrange
            const concession = buildPendingPublicationConcession({
                law: ConcessionLaw.Zk,
                procedureId,
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Construction,
                constructionSubTypes: ["TRANSPORT"],
                jointConcedents,
            });

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence,
                publishedAt,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.publicationNumber).toBe("2318-371/11.07.2026");
        });

        it.each([
            {
                law: ConcessionLaw.Zv,
                concessionSubjectType: ConcessionSubjectType.MineralWater,
                expectedPublicationNumber: "2147-371/11.07.2026",
            },
            {
                law: ConcessionLaw.Zuchk,
                concessionSubjectType: ConcessionSubjectType.SeaBeach,
                expectedPublicationNumber: "2157-371/11.07.2026",
            },
            {
                law: ConcessionLaw.Zpb,
                concessionSubjectType:
                    ConcessionSubjectType.UndergroundResources,
                expectedPublicationNumber: "2167-371/11.07.2026",
            },
        ])(
            "mints a $law concession's Lot ID with its own subject digit and the below-threshold digit",
            ({ law, concessionSubjectType, expectedPublicationNumber }) => {
                // Arrange
                const concession = buildPendingPublicationConcession({
                    law,
                    concessionSubjectType,
                    isAboveEuropeanThreshold: null,
                });

                // Act
                const result = concession.open({
                    concedentType: "state",
                    sequence,
                    publishedAt,
                });

                // Assert
                expectSuccessResult(result);
                expect(concession.publicationNumber).toBe(
                    expectedPublicationNumber,
                );
            },
        );

        it("keeps a Lot ID that was already minted", () => {
            // Arrange
            const existingPublicationNumber = "2157-12/01.02.2026";
            const concession = buildPendingPublicationConcession({
                publicationNumber: existingPublicationNumber,
            });

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence: null,
                publishedAt,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.publicationNumber).toBe(
                existingPublicationNumber,
            );
            expect(concession.status).toBe(ConcessionStatus.Open);
        });
    });

    describe("failure", () => {
        it("refuses a concession that is not awaiting publication", () => {
            // Arrange
            const concession = new Concession(buildPublishableProps());

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence,
                publishedAt,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(concession.publicationNumber).toBeNull();
        });

        it("refuses an unmapped grantor type rather than emit a wrong digit", () => {
            // Arrange
            const concession = buildPendingPublicationConcession();

            // Act
            const result = concession.open({
                concedentType: "unknown",
                sequence,
                publishedAt,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(concession.publicationNumber).toBeNull();
        });

        it("refuses to mint a first Lot ID without an allocated sequence", () => {
            // Arrange
            const concession = buildPendingPublicationConcession();

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence: null,
                publishedAt,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("Concession.validateForPublication", () => {
    describe("success", () => {
        it("accepts a ЗК draft carrying the whole mandatory set", () => {
            // Arrange
            const concession = new Concession(buildPublishableProps(zk()));

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        // A concession may genuinely owe none of these and perform no services,
        // and there is no way to say so other than by leaving them unstated: ЗК's
        // §4.11.1 «дължимо концесионно възнаграждение» ships a «не» option, and a
        // works concession has no services table to fill.
        it("accepts a ЗК draft that states no services, no remuneration and no investment programme", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    zk({
                        services: [],
                        investmentProgramAmountEur: null,
                        minimumConcessionRemunerationEur: null,
                        concessionPaymentsEur: null,
                        worksVolume: null,
                        additionalCpvCodes: [],
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it("accepts a ЗК draft that answers no to EU funding, which is an answer rather than a blank", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    zk({
                        euFundedProject: false,
                        euProjectInformation: null,
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it.each(specialLaws)(
            "accepts a %s draft holding only the name, the subject and the point on the map",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = new Concession(
                    buildConcessionProps({
                        law,
                        concessionSubjectType,
                        geoLat: 42.5,
                        geoLng: 27.47,
                    }),
                );

                // Act
                const result = concession.validateForPublication();

                // Assert
                expectSuccessResult(result);
            },
        );

        it("accepts a ЗК concession without an entry-into-force date", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(zk({ contractStartsOn: null })),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("reports every missing mandatory field of a ЗК draft", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const mandatoryPaths = [
                ["subjectShortDescription"],
                ["placesOfPerformance"],
                ["objectShortDescription"],
                ["concessionTerritory"],
                ["geoLat"],
                ["geoLng"],
                ["awardDecisionNumber"],
                ["awardDecisionDate"],
                ["awardedParticipantRank"],
                ["estimatedValueEur"],
                ["economicActivities"],
                ["euFundedProject"],
                ["concessionaireName"],
                ["concessionaireRegistrationData"],
                ["concessionaireNationality"],
                ["contractValueEur"],
                ["contractSignedOn"],
                ["contractDurationMonths"],
                ["mainCpvCode"],
            ];

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: mandatoryPaths,
            });
        });

        it.each(specialLaws)(
            "requires only the point on the map of a %s draft",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = new Concession(
                    buildConcessionProps({ law, concessionSubjectType }),
                );
                const requiredPaths = [["geoLat"], ["geoLng"]];

                // Act
                const result = concession.validateForPublication();

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: requiredPaths,
                });
                expect(result.error.issues?.map((issue) => issue.path)).toEqual(
                    requiredPaths,
                );
            },
        );

        it("requires the works sub-classification when the subject is строителство", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    zk({
                        concessionSubjectType:
                            ConcessionSubjectType.Construction,
                        constructionSubTypes: [],
                        servicesSubTypes: [],
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["constructionSubTypes"]],
            });
        });

        it("requires the services sub-classification when the subject is услуги", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(zk({ servicesSubTypes: [] })),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["servicesSubTypes"]],
            });
        });

        it("rejects a settlement outside the selected municipality", () => {
            // Arrange
            const foreignMunicipality = (() => {
                const municipality = settlements.all.find(
                    (candidate) =>
                        candidate.municipalityId !==
                        placeOfPerformance.municipality,
                );

                if (!municipality) {
                    throw new Error(
                        "Expected the nomenclatures to include a second municipality.",
                    );
                }

                return municipality.municipalityId;
            })();
            const concession = new Concession(
                buildPublishableProps(
                    zk({
                        placesOfPerformance: [
                            {
                                ...placeOfPerformance,
                                municipality: foreignMunicipality,
                            },
                        ],
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["placesOfPerformance", "0", "settlement"]],
            });
        });

        it("refuses a concession that has left Draft", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps({ status: ConcessionStatus.Open }),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

const enrichedAt = new Date("2026-10-19T08:00:00.000Z");

function buildEnrichInput(
    overrides: Partial<ConcessionUpdateBasicDataInput> = {},
): ConcessionUpdateBasicDataInput {
    return buildBasicDataInput({
        awardDecisionNumber,
        awardDecisionDate,
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        estimatedValueEur,
        economicActivities,
        euFundedProject: false,
        ...overrides,
    });
}

function buildMigratedOpenZkConcession(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return buildOpenConcession(
        migrated({
            law: ConcessionLaw.Zk,
            origin: ConcessionOrigin.Procedure,
            procedureId,
            isAboveEuropeanThreshold: false,
            concessionSubjectType: ConcessionSubjectType.Services,
            servicesSubTypes: ["business"],
            ...overrides,
        }),
    );
}

describe("Concession.enrichMigratedBasicData", () => {
    describe("success", () => {
        it("applies the submitted basic data and records when it was enriched", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession();
            const enrichedName = "Обогатено наименование на концесията";
            const input = buildEnrichInput({ concessionName: enrichedName });

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionName).toBe(enrichedName);
            expect(concession.basicDataEnrichedAt).toEqual(enrichedAt);
            expect(concession.isAwaitingEnrichment).toBe(false);
            expect(concession.status).toBe(ConcessionStatus.Open);
        });

        it("corrects the subject of a procedure-born ЗК concession to a legacy one and clears its sub-types", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession();
            const input = buildEnrichInput({
                subject: {
                    concessionSubjectType:
                        ConcessionSubjectType.LegacyServicesZk2006,
                    constructionSubTypes: [],
                    servicesSubTypes: [],
                },
            });

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.LegacyServicesZk2006,
            );
            expect(concession.servicesSubTypes).toEqual([]);
        });

        it("keeps the subject of a ЗК concession when none is submitted", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession();
            const input = buildEnrichInput();

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
            expect(concession.servicesSubTypes).toEqual(["business"]);
        });

        it("records the enriched term of a ЗК concession migrated without one as its initial term", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession({
                contractDurationMonths: null,
                initialContractDurationMonths: null,
            });
            const enrichedTermMonths = 96;
            const input = buildEnrichInput({
                contractDurationMonths: enrichedTermMonths,
            });

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.initialContractDurationMonths).toBe(
                enrichedTermMonths,
            );
        });

        it("keeps the initial term a migrated ЗК concession already has", () => {
            // Arrange
            const migratedInitialTermMonths = 120;
            const concession = buildMigratedOpenZkConcession({
                contractDurationMonths: migratedInitialTermMonths,
                initialContractDurationMonths: migratedInitialTermMonths,
            });
            const input = buildEnrichInput({ contractDurationMonths: 150 });

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.initialContractDurationMonths).toBe(
                migratedInitialTermMonths,
            );
        });
    });

    describe("failure", () => {
        it("rejects a concession whose basic data is already enriched", () => {
            // Arrange
            const earlier = new Date("2026-10-01T08:00:00.000Z");
            const concession = buildOpenConcession(
                migrated({ basicDataEnrichedAt: earlier }),
            );

            // Act
            const result = concession.enrichMigratedBasicData(
                buildEnrichInput(),
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            expect(concession.basicDataEnrichedAt).toEqual(earlier);
        });

        it("rejects an open concession created in the registry", () => {
            // Arrange
            const concession = buildOpenConcession();

            // Act
            const result = concession.enrichMigratedBasicData(
                buildEnrichInput(),
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            expect(concession.basicDataEnrichedAt).toBeNull();
        });

        it("rejects a special-law concession, which is enriched with its reduced basic data", () => {
            // Arrange
            const concession = buildOpenConcession(migrated());

            // Act
            const result = concession.enrichMigratedBasicData(
                buildEnrichInput(),
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            );
            expect(concession.basicDataEnrichedAt).toBeNull();
        });

        it("requires the awarded participant of a procedure-born ЗК concession", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession();
            const input = buildEnrichInput({
                concessionName: "Обогатено наименование на концесията",
                awardedParticipantRank: null,
            });

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipantRank"]],
            });
            expect(concession.concessionName).toBe(concessionName);
            expect(concession.basicDataEnrichedAt).toBeNull();
        });

        it("requires the awarded participant of a migrated ЗК concession whose procedure the previous registry does not hold", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession({
                origin: ConcessionOrigin.LegacyProcedure,
                procedureId: null,
            });
            const input = buildEnrichInput({ awardedParticipantRank: null });

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipantRank"]],
            });
            expect(concession.basicDataEnrichedAt).toBeNull();
        });

        it("requires the sub-types of a construction subject", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession();
            const input = buildEnrichInput({
                subject: {
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    constructionSubTypes: [],
                    servicesSubTypes: [],
                },
            });

            // Act
            const result = concession.enrichMigratedBasicData(
                input,
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["constructionSubTypes"]],
            });
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
        });
    });
});

describe("Concession.enrichMigratedSpecialLawBasicData", () => {
    const specialLawEnrichInput = {
        concessionName: "  Обогатено наименование на плажа  ",
        concedentName: "  Министър на туризма  ",
        geoLat: 43.21,
        geoLng: 28.01,
    };

    describe("success", () => {
        it("applies the reduced basic data and records when it was enriched, leaving every other column as migrated", () => {
            // Arrange
            const concession = buildOpenConcession(migrated());

            // Act
            const result = concession.enrichMigratedSpecialLawBasicData(
                specialLawEnrichInput,
                enrichedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionName).toBe(
                "Обогатено наименование на плажа",
            );
            expect(concession.concedentName).toBe("Министър на туризма");
            expect(concession.geoLat).toBe(43.21);
            expect(concession.geoLng).toBe(28.01);
            expect(concession.concessionaireName).toBe(concessionaireName);
            expect(concession.basicDataEnrichedAt).toEqual(enrichedAt);
            expect(concession.isAwaitingEnrichment).toBe(false);
        });
    });

    describe("failure", () => {
        it("rejects a concession whose basic data is already enriched", () => {
            // Arrange
            const earlier = new Date("2026-10-01T08:00:00.000Z");
            const concession = buildOpenConcession(
                migrated({ basicDataEnrichedAt: earlier }),
            );

            // Act
            const result = concession.enrichMigratedSpecialLawBasicData(
                specialLawEnrichInput,
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            expect(concession.basicDataEnrichedAt).toEqual(earlier);
        });

        it.each([
            [ConcessionLaw.Zpb, ConcessionSubjectType.UndergroundResources],
            [ConcessionLaw.Zv, ConcessionSubjectType.MineralWater],
        ] as const)(
            "rejects a %s concession, which is enriched through its working copy",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = buildOpenConcession(
                    migrated({ law, concessionSubjectType }),
                );

                // Act
                const result = concession.enrichMigratedSpecialLawBasicData(
                    specialLawEnrichInput,
                    enrichedAt,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.migratedRecord.errors
                        .enrichmentRequiresWorkingCopy,
                );
                expect(concession.basicDataEnrichedAt).toBeNull();
                expect(concession.concessionName).toBe(concessionName);
            },
        );

        it("rejects a ЗК concession, which is enriched with its full basic data", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession();

            // Act
            const result = concession.enrichMigratedSpecialLawBasicData(
                specialLawEnrichInput,
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            );
            expect(concession.basicDataEnrichedAt).toBeNull();
        });

        it("requires the concedent name and the coordinates", () => {
            // Arrange
            const concession = buildOpenConcession(migrated());

            // Act
            const result = concession.enrichMigratedSpecialLawBasicData(
                {
                    ...specialLawEnrichInput,
                    concedentName: " ",
                    geoLat: null,
                    geoLng: null,
                },
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concedentName"], ["geoLat"], ["geoLng"]],
            });
            expect(concession.basicDataEnrichedAt).toBeNull();
        });
    });
});

describe("Concession.updateConcessionBasicData", () => {
    describe("success", () => {
        it("records the contract term and value on a draft", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.contractValueEur).toBe(contractValueEur);
            expect(concession.contractSignedOn).toEqual(contractSignedOn);
            expect(concession.contractStartsOn).toEqual(contractStartsOn);
            expect(concession.contractDurationMonths).toBe(
                contractDurationMonths,
            );
        });

        it("records what the register holds about the concession itself", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const input = buildBasicDataInput();

            // Act
            const result = concession.updateConcessionBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(concession.subjectShortDescription).toBe(
                input.subjectShortDescription,
            );
            expect(concession.placesOfPerformance).toEqual(
                input.placesOfPerformance,
            );
            expect(concession.concessionTerritory).toBe(
                input.concessionTerritory,
            );
            expect(concession.concessionaireName).toBe(
                input.concessionaireName,
            );
        });

        // The lock that used to refuse this call is gone. A ЗК concession starts
        // out holding what its procedure said, and from then on the register's
        // entry is the register's own record; its amendment notice reports these
        // very fields, so an author who cannot edit them cannot announce a change
        // to them either
        // (docs/adr/0013-concession-amendment-publication-forms.md).
        it("records the data on a concession born from a procedure", () => {
            // Arrange
            const seedResult = Concession.createFromProcedure(
                buildProcedureSeed(),
            );
            expectSuccessResult(seedResult);
            const { concession } = seedResult.value;
            const amendedConcessionaire = "Друг концесионер ЕООД";

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    concessionaireName: amendedConcessionaire,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionaireName).toBe(amendedConcessionaire);
        });

        // Autosave fires on every debounced change, so a request routinely
        // carries one field the author has just filled and nothing else; the
        // fields they have not reached yet must not be validated as missing.
        it("accepts a single provided field and leaves the rest unset", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const input = buildBasicDataInput({
                contractSignedOn: null,
                contractStartsOn: null,
                contractDurationMonths: null,
                subjectShortDescription: null,
                placesOfPerformance: [],
                objectShortDescription: null,
                geoLat: null,
                geoLng: null,
                concessionaireName: null,
                concessionaireRegistrationData: null,
                concessionaireNationality: null,
                concessionaireIsGroup: null,
            });

            // Act
            const result = concession.updateConcessionBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(concession.contractValueEur).toBe(contractValueEur);
            expect(concession.contractSignedOn).toBeNull();
            expect(concession.contractDurationMonths).toBeNull();
            expect(concession.subjectShortDescription).toBeNull();
            expect(concession.placesOfPerformance).toEqual([]);
            expect(concession.concessionaireName).toBeNull();
        });

        it("accepts an object short description at the 4000-character bound", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const boundedDescription = "x".repeat(4000);

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    objectShortDescription: boundedDescription,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.objectShortDescription).toBe(boundedDescription);
        });
    });

    describe("failure", () => {
        it("refuses a concession outside Draft", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(
                    zk({ status: ConcessionStatus.PendingPublication }),
                ),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.notInDraftStatus,
            );
            expect(concession.contractValueEur).toBeNull();
        });

        it.each(specialLaws)(
            "refuses a %s concession, which has its own basic-data update",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = new Concession(
                    buildConcessionProps({ law, concessionSubjectType }),
                );
                const input = buildBasicDataInput({
                    concessionName: "Концесия за морски плаж Северен",
                });

                // Act
                const result = concession.updateConcessionBasicData(input);

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.concessions.errors
                        .specialLawConcessionRequiresDedicatedUpdate,
                );
                expect(concession.concessionName).toBe(concessionName);
                expect(concession.contractValueEur).toBeNull();
            },
        );

        it("rejects a contract term beyond the 420-month bound", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const tooLongTerm = 421;

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: tooLongTerm }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractDurationMonths"]],
            });
        });

        it("rejects an object short description beyond the 8000-character bound", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const tooLongDescription = "x".repeat(StringType.Text8000 + 1);

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    objectShortDescription: tooLongDescription,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["objectShortDescription"]],
            });
        });

        it("rejects group data on a concessionaire that is not a group", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    concessionaireIsGroup: false,
                    concessionaireGroupMembers: [
                        { name: "Партньор ЕООД", registrationData: "ЕИК 111" },
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionaireGroupMembers"]],
            });
        });

        it("rejects more additional CPV codes than the registry allows", () => {
            // Arrange
            const cpvCode = cpvCodes.all[0].id;
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    additionalCpvCodes: Array.from(
                        { length: 11 },
                        () => cpvCode,
                    ),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalCpvCodes"]],
            });
        });

        it("rejects an additional CPV code that is not in the nomenclature", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    additionalCpvCodes: ["not-a-cpv-code"],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalCpvCodes"]],
            });
        });

        it("rejects an additional CPV code that repeats the main CPV code", () => {
            // Arrange
            const cpvCode = cpvCodes.all[0].id;
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    mainCpvCode: cpvCode,
                    additionalCpvCodes: [cpvCode],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalCpvCodes"]],
            });
        });

        it("rejects more places of performance than the registry allows", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    placesOfPerformance: Array.from({ length: 51 }, () => ({
                        ...placeOfPerformance,
                    })),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["placesOfPerformance"]],
            });
        });

        it("rejects more services than the registry allows", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const cpvCode = cpvCodes.all[0].id;

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    services: Array.from({ length: 101 }, (_, index) => ({
                        key: `service-${index}`,
                        name: "Услуга",
                        cpvCode,
                        priceEur: 100,
                    })),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["services"]],
            });
        });

        it("rejects a service row whose key repeats an earlier row", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const cpvCode = cpvCodes.all[0].id;
            const repeatedKey = "service-key";
            const serviceRow = {
                key: repeatedKey,
                name: "Услуга",
                cpvCode,
                priceEur: 100,
            };

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    services: [serviceRow, serviceRow],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["services", "1", "key"]],
            });
        });

        it("rejects more economic activities than the registry allows", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    economicActivities: Array.from(
                        { length: 101 },
                        (_, index) => ({
                            key: `activity-${index}`,
                            description: "Търговска дейност",
                        }),
                    ),
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["economicActivities"]],
            });
        });

        it("rejects an economic activity whose key repeats an earlier one", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));
            const activity = {
                key: "019ee082-1de6-7000-a92b-01af505a2bbc",
                description: "Търговска дейност",
            };

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    economicActivities: [activity, activity],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["economicActivities", "1", "key"]],
            });
        });

        it("rejects a project description for a concession that is not EU-funded", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    euFundedProject: false,
                    euProjectInformation: "Проект по програма Хоризонт",
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["euProjectInformation"]],
            });
        });

        it("requires group members for a concessionaire that is a group", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    concessionaireIsGroup: true,
                    concessionaireGroupMembers: [],
                    concessionaireGroupRepresentative: "Партньор ЕООД",
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionaireGroupMembers"]],
            });
        });

        it("rejects a concessionaire nationality outside the country nomenclature", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    concessionaireNationality: "ZZZ",
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionaireNationality"]],
            });
        });
    });
});

describe("Concession.updateSpecialLawBasicData", () => {
    describe("success", () => {
        it.each(specialLaws)(
            "records the trimmed name and the point on the map on a %s draft",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = new Concession(
                    buildConcessionProps({ law, concessionSubjectType }),
                );
                const updatedName = "Концесия за морски плаж Северен";
                const geoLat = 43.2;
                const geoLng = 28.01;

                // Act
                const result = concession.updateSpecialLawBasicData({
                    concessionName: `  ${updatedName}  `,
                    concedentName: "Кмет на община Тестово",
                    geoLat,
                    geoLng,
                });

                // Assert
                expectSuccessResult(result);
                expect(concession.concessionName).toBe(updatedName);
                expect(concession.geoLat).toBe(geoLat);
                expect(concession.geoLng).toBe(geoLng);
                expect(concession.law).toBe(law);
                expect(concession.concessionSubjectType).toBe(
                    concessionSubjectType,
                );
            },
        );

        it("clears the point on the map, which only publication requires", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({ geoLat: 42.5, geoLng: 27.47 }),
            );

            // Act
            const result = concession.updateSpecialLawBasicData({
                concessionName,
                concedentName: "Кмет на община Тестово",
                geoLat: null,
                geoLng: null,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.geoLat).toBeNull();
            expect(concession.geoLng).toBeNull();
        });
    });

    describe("failure", () => {
        it("refuses a ЗК concession, which keeps the whole field set", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateSpecialLawBasicData({
                concessionName: "Концесия за морски плаж Северен",
                concedentName: "Кмет на община Тестово",
                geoLat: 43.2,
                geoLng: 28.01,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            );
            expect(concession.concessionName).toBe(concessionName);
            expect(concession.geoLat).toBeNull();
        });

        it("refuses a concession outside Draft", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    status: ConcessionStatus.PendingPublication,
                }),
            );

            // Act
            const result = concession.updateSpecialLawBasicData({
                concessionName: "Концесия за морски плаж Северен",
                concedentName: "Кмет на община Тестово",
                geoLat: 43.2,
                geoLng: 28.01,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.notInDraftStatus,
            );
            expect(concession.concessionName).toBe(concessionName);
            expect(concession.geoLat).toBeNull();
        });

        it.each([
            ["a blank", "   "],
            ["a too short", "Плаж"],
        ])("rejects %s name", (_label, invalidName) => {
            // Arrange
            const concession = new Concession(buildConcessionProps());

            // Act
            const result = concession.updateSpecialLawBasicData({
                concessionName: invalidName,
                concedentName: "Кмет на община Тестово",
                geoLat: 43.2,
                geoLng: 28.01,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
            expect(concession.concessionName).toBe(concessionName);
            expect(concession.geoLat).toBeNull();
        });

        it("rejects a point outside the latitude and longitude ranges", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps());

            // Act
            const result = concession.updateSpecialLawBasicData({
                concessionName,
                concedentName: "Кмет на община Тестово",
                geoLat: 90.5,
                geoLng: -180.5,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["geoLat"], ["geoLng"]],
            });
            expect(concession.geoLat).toBeNull();
            expect(concession.geoLng).toBeNull();
        });
    });
});

describe("Concession.beginPublication", () => {
    describe("success", () => {
        it("moves a complete draft to awaiting publication", () => {
            // Arrange
            const concession = new Concession(buildPublishableProps());

            // Act
            const result = concession.beginPublication();

            // Assert
            expectSuccessResult(result);
            expect(concession.status).toBe(ConcessionStatus.PendingPublication);
        });
    });

    describe("failure", () => {
        it("leaves an incomplete draft where it was and reports its issues", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.beginPublication();

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(concession.status).toBe(ConcessionStatus.Draft);
            expect(
                result.error.issues?.some((issue) =>
                    pathMatches(issue.path, ["contractValueEur"]),
                ),
            ).toBe(true);
        });
    });
});

describe("Concession.returnToDraft", () => {
    describe("success", () => {
        it("sends a concession awaiting publication back to Draft", () => {
            // Arrange
            const concession = buildPendingPublicationConcession();

            // Act
            const result = concession.returnToDraft();

            // Assert
            expectSuccessResult(result);
            expect(concession.status).toBe(ConcessionStatus.Draft);
        });

        it("is a no-op for a concession that never left Draft", () => {
            // Arrange
            const concession = new Concession(buildPublishableProps());

            // Act
            const result = concession.returnToDraft();

            // Assert
            expectSuccessResult(result);
            expect(concession.status).toBe(ConcessionStatus.Draft);
        });
    });

    describe("failure", () => {
        it("refuses a concession already in force", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps({ status: ConcessionStatus.Open }),
            );

            // Act
            const result = concession.returnToDraft();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(concession.status).toBe(ConcessionStatus.Open);
        });
    });
});

describe("Concession.ensureNotAwaitingEnrichment", () => {
    describe("success", () => {
        it("passes once a migrated open concession has its basic data enriched", () => {
            // Arrange
            const concession = buildOpenConcession(
                migrated({ basicDataEnrichedAt: enrichedAt }),
            );

            // Act
            const result = concession.ensureNotAwaitingEnrichment();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a migrated open concession awaiting enrichment", () => {
            // Arrange
            const concession = buildOpenConcession(migrated());

            // Act
            const result = concession.ensureNotAwaitingEnrichment();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
        });
    });
});

describe("Concession actions while awaiting enrichment", () => {
    describe("success", () => {
        it("terminates a migrated concession once its basic data is enriched", () => {
            // Arrange
            const concession = buildOpenConcession(
                migrated({ basicDataEnrichedAt: enrichedAt }),
            );

            // Act
            const result = concession.terminate({ terminatedOn });

            // Assert
            expectSuccessResult(result);
            expect(concession.status).toBe(ConcessionStatus.Terminated);
        });
    });

    describe("failure", () => {
        it.each([
            {
                action: "createAmendment",
                act: (concession: Concession) => concession.createAmendment(),
            },
            {
                action: "terminate",
                act: (concession: Concession) =>
                    concession.terminate({ terminatedOn }),
            },
        ])("refuses $action", ({ act }) => {
            // Arrange
            const concession = buildOpenConcession(migrated());

            // Act
            const result = act(concession);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
            expect(concession.status).toBe(ConcessionStatus.Open);
        });
    });
});

describe("Concession.terminate", () => {
    describe("success", () => {
        it("ends a concession in force on the given date", () => {
            // Arrange
            const concession = buildOpenConcession();

            // Act
            const result = concession.terminate({ terminatedOn });

            // Assert
            expectSuccessResult(result);
            expect(concession.status).toBe(ConcessionStatus.Terminated);
            expect(concession.terminatedOn).toEqual(terminatedOn);
        });

        it("keeps the termination date safe from a mutated getter result", () => {
            // Arrange
            const concession = buildOpenConcession();
            expectSuccessResult(concession.terminate({ terminatedOn }));

            // Act
            concession.terminatedOn?.setUTCFullYear(1999);

            // Assert
            expect(concession.terminatedOn).toEqual(terminatedOn);
        });
    });

    describe("failure", () => {
        it.each([
            ConcessionStatus.Draft,
            ConcessionStatus.PendingPublication,
            ConcessionStatus.Terminated,
        ])(
            "refuses a concession in status %s, leaving it undated",
            (status) => {
                // Arrange
                const concession = new Concession(
                    buildPublishableProps({ status }),
                );

                // Act
                const result = concession.terminate({ terminatedOn });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(concession.status).toBe(status);
                expect(concession.terminatedOn).toBeNull();
            },
        );
    });
});

describe("Concession.ensureDeletable", () => {
    describe("success", () => {
        it("allows a special-law draft that is not an amendment", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps());

            // Act
            const result = concession.ensureDeletable();

            // Assert
            expectSuccessResult(result);
        });

        it("allows a manually created ЗК concession, which carries no procedureId", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    law: ConcessionLaw.Zk,
                    procedureId: null,
                }),
            );

            // Act
            const result = concession.ensureDeletable();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses a concession that is not a draft", () => {
            // Arrange
            const concession = buildOpenConcession();

            // Act
            const result = concession.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.notInDraftStatus,
            );
        });

        it("refuses an amendment", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    amendmentOfConcessionId: originalConcessionId,
                }),
            );

            // Act
            const result = concession.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.amendmentCannotBeDeleted,
            );
        });

        it("refuses a concession created from a procedure, regardless of its law", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: false,
                }),
            );

            // Act
            const result = concession.ensureDeletable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.procedureConcessionCannotBeDeleted,
            );
        });
    });
});

describe("Concession.delete", () => {
    describe("success", () => {
        it("soft-deletes a special-law draft", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps());
            const deletedAt = new Date("2026-08-15T10:00:00.000Z");

            // Act
            const result = concession.delete({ deletedAt });

            // Assert
            expectSuccessResult(result);
            expect(concession.status).toBe(ConcessionStatus.Deleted);
            expect(concession.deletedAt).toEqual(deletedAt);
        });
    });

    describe("failure", () => {
        it("refuses a concession created from a procedure, leaving it undeleted", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: false,
                }),
            );
            const deletedAt = new Date("2026-08-15T10:00:00.000Z");

            // Act
            const result = concession.delete({ deletedAt });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(concession.status).toBe(ConcessionStatus.Draft);
            expect(concession.deletedAt).toBeNull();
        });
    });
});

describe("Concession.createAmendment", () => {
    describe("success", () => {
        it("copies every business field of a ЗК concession in force, carrying no procedure of its own", () => {
            // Arrange
            const publicationNumber = "2158-371/11.07.2026";
            const procedurePublicationNumber = "1158-42/03.02.2026";
            const original = buildOpenConcession({
                law: ConcessionLaw.Zk,
                procedureId,
                procedurePublicationNumber,
                publicationNumber,
                isAboveEuropeanThreshold: true,
                jointConcedents,
            });

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.id).not.toBe(original.id);
            expect(amendment.amendmentOfConcessionId).toBe(original.id);
            expect(amendment.isAmendment).toBe(true);
            expect(amendment.status).toBe(ConcessionStatus.Draft);
            expect(amendment.law).toBe(ConcessionLaw.Zk);
            expect(amendment.isAboveEuropeanThreshold).toBe(true);
            expect(amendment.concessionSubjectType).toBe(
                original.concessionSubjectType,
            );
            expect(amendment.publicationNumber).toBe(publicationNumber);
            expect(amendment.procedurePublicationNumber).toBe(
                procedurePublicationNumber,
            );
            expect(amendment.jointConcedentOrganizationIds).toEqual(
                jointConcedentOrganizationIds,
            );
            expect(amendment.contractValueEur).toBe(contractValueEur);
            expect(amendment.contractSignedOn).toEqual(contractSignedOn);
            expect(amendment.contractStartsOn).toEqual(contractStartsOn);
            expect(amendment.contractDurationMonths).toBe(
                contractDurationMonths,
            );
            expect(amendment.terminatedOn).toBeNull();
            expect(amendment.procedureId).toBeNull();
        });

        // The assertion the whole origin-discriminator decision rests on: the
        // amendment carries no procedureId, so only `law` can still say where a
        // ЗК concession came from.
        it("keeps a ЗК amendment recognizable as ЗК even though its procedureId is null", () => {
            // Arrange
            const original = buildOpenConcession({
                law: ConcessionLaw.Zk,
                procedureId,
                isAboveEuropeanThreshold: false,
            });

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.procedureId).toBeNull();
            expect(amendment.isZkConcession).toBe(true);
        });

        // The migration's origin for a ЗК concession whose procedure the
        // previous registry does not hold: it carries no procedureId to begin
        // with, so the copied origin is all that keeps it apart from a
        // Приложение № 4 exception on the amendment.
        it("copies the migrated LEGACY_PROCEDURE origin onto an amendment, which stays an ordinary ЗК concession", () => {
            // Arrange
            const original = buildOpenConcession({
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.LegacyProcedure,
                procedureId: null,
                isMigrated: true,
                basicDataEnrichedAt: new Date("2026-10-20T08:00:00.000Z"),
                isAboveEuropeanThreshold: false,
            });

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.origin).toBe(ConcessionOrigin.LegacyProcedure);
            expect(amendment.procedureId).toBeNull();
            expect(amendment.isZkConcession).toBe(true);
            expect(amendment.isAnnex4Exception).toBe(false);
            expect(amendment.isMigrated).toBe(true);
        });

        it("copies the concessionaire group of a special-law concession without sharing the array", () => {
            // Arrange
            const groupMembers = [
                { name: "Плаж Изток ЕООД", registrationData: "ЕИК 111222333" },
            ];
            const original = buildOpenConcession({
                concessionaireIsGroup: true,
                concessionaireGroupMembers: groupMembers,
                concessionaireGroupRepresentative: concessionaireName,
            });

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.isZkConcession).toBe(false);
            expect(amendment.concessionaireGroupMembers).toEqual(groupMembers);
            expect(amendment.concessionaireGroupMembers).not.toBe(groupMembers);
        });
    });

    describe("failure", () => {
        it.each([
            ConcessionStatus.Draft,
            ConcessionStatus.PendingPublication,
            ConcessionStatus.Terminated,
        ])(
            "refuses a concession in status %s, which is not in force",
            (status) => {
                // Arrange
                const concession = new Concession(
                    buildPublishableProps({
                        status,
                        terminatedOn:
                            status === ConcessionStatus.Terminated
                                ? terminatedOn
                                : null,
                    }),
                );

                // Act
                const result = concession.createAmendment();

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
            },
        );

        it("refuses a concession that is itself an amendment", () => {
            // Arrange
            const amendment = buildOpenConcession({
                amendmentOfConcessionId: originalConcessionId,
            });

            // Act
            const result = amendment.createAmendment();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(amendment.amendmentOfConcessionId).toBe(
                originalConcessionId,
            );
        });
    });
});

describe("Concession.updateConcessionBasicData on an amendment", () => {
    describe("success", () => {
        it("edits the whole field set inside an amendment of a ЗК concession", () => {
            // Arrange
            const amendmentResult = buildOpenConcession(
                zk({ isAboveEuropeanThreshold: true }),
            ).createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;
            const amendedConcessionaire = "Друг концесионер ЕООД";
            const input = buildBasicDataInput({
                concessionName: "Концесия за морски плаж Северен",
                concessionaireName: amendedConcessionaire,
            });

            // Act
            const result = amendment.updateConcessionBasicData(input);

            // Assert
            expectSuccessResult(result);
            expect(amendment.concessionName).toBe(input.concessionName);
            expect(amendment.concessionaireName).toBe(amendedConcessionaire);
        });
    });
});

describe("Concession.updateSpecialLawBasicData on an amendment", () => {
    describe("success", () => {
        it("edits the name and the point on the map inside an amendment of a special-law concession", () => {
            // Arrange
            const amendmentResult = buildOpenConcession().createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;
            const amendedName = "Концесия за морски плаж Северен";
            const geoLat = 43.2;
            const geoLng = 28.01;

            // Act
            const result = amendment.updateSpecialLawBasicData({
                concessionName: amendedName,
                concedentName: "Кмет на община Тестово",
                geoLat,
                geoLng,
            });

            // Assert
            expectSuccessResult(result);
            expect(amendment.concessionName).toBe(amendedName);
            expect(amendment.geoLat).toBe(geoLat);
            expect(amendment.geoLng).toBe(geoLng);
        });
    });
});

describe("Concession lifecycle transitions on an amendment", () => {
    describe("success", () => {
        it("lets an amendment enter and leave the publication pipeline, which is how its own notice is published", () => {
            // Arrange
            const amendmentResult = buildOpenConcession().createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;

            // Act
            const beginResult = amendment.beginPublication();
            const returnResult = amendment.returnToDraft();

            // Assert
            expectSuccessResult(beginResult);
            expectSuccessResult(returnResult);
            expect(amendment.status).toBe(ConcessionStatus.Draft);
        });
    });

    describe("failure", () => {
        it("refuses to bring an amendment into force, which would mint a second Lot ID", () => {
            // Arrange
            const amendmentResult = buildOpenConcession({
                publicationNumber: null,
            }).createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;
            expectSuccessResult(amendment.beginPublication());

            // Act
            const result = amendment.open({
                concedentType: "state",
                sequence,
                publishedAt,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(amendment.status).toBe(ConcessionStatus.PendingPublication);
            expect(amendment.publicationNumber).toBeNull();
        });
    });
});

// A draft under Приложение № 4 към чл. 26 ЗК: ЗК, no procedure, the threshold
// fixed at creation and the subject not chosen yet.
function annex4(
    overrides: Partial<ConcessionProps> = {},
): Partial<ConcessionProps> {
    return {
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Annex4Exception,
        isAboveEuropeanThreshold: true,
        concessionSubjectType: null,
        ...overrides,
    };
}

describe("Concession.createAnnex4Exception", () => {
    describe("success", () => {
        it("sets ЗК and the Приложение № 4 origin with the given threshold, no procedure and no subject", () => {
            // Arrange
            const isAboveEuropeanThreshold = true;

            // Act
            const result = Concession.createAnnex4Exception({
                concedentOrganizationId,
                concessionName,
                concedentName: "Кмет на община Тестово",
                isAboveEuropeanThreshold,
            });

            // Assert
            expectSuccessResult(result);
            const { concession } = result.value;
            expect(concession.law).toBe(ConcessionLaw.Zk);
            expect(concession.origin).toBe(ConcessionOrigin.Annex4Exception);
            expect(concession.isAnnex4Exception).toBe(true);
            expect(concession.isZkConcession).toBe(true);
            expect(concession.isAboveEuropeanThreshold).toBe(
                isAboveEuropeanThreshold,
            );
            expect(concession.procedureId).toBeNull();
            expect(concession.concessionSubjectType).toBeNull();
            expect(concession.constructionSubTypes).toEqual([]);
            expect(concession.servicesSubTypes).toEqual([]);
            expect(concession.status).toBe(ConcessionStatus.Draft);
            expect(concession.isJointConcession).toBe(false);
        });

        it("accepts a concession name over TED's limit but within the general one below the EU threshold", () => {
            // Arrange
            const longName = "К".repeat(StringType.Text400 + 1);

            // Act
            const result = Concession.createAnnex4Exception({
                concedentOrganizationId,
                concessionName: longName,
                concedentName: "Кмет на община Тестово",
                isAboveEuropeanThreshold: false,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.concessionName).toBe(longName);
        });
    });

    describe("failure", () => {
        it("rejects a concession name exceeding TED's shorter limit above the EU threshold", () => {
            // Act
            const result = Concession.createAnnex4Exception({
                concedentOrganizationId,
                concessionName: "К".repeat(StringType.Text400 + 1),
                concedentName: "Кмет на община Тестово",
                isAboveEuropeanThreshold: true,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
        });
    });
});

describe("Concession.updateConcessionBasicData with a subject", () => {
    describe("success", () => {
        it("records the chosen subject and its sub-types on a draft under Приложение № 4", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(annex4()));
            const constructionSubTypes = ["new_build", "business"];

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType:
                            ConcessionSubjectType.Construction,
                        constructionSubTypes,
                        servicesSubTypes: ["business"],
                    },
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Construction,
            );
            expect(concession.constructionSubTypes).toEqual(
                constructionSubTypes,
            );
            expect(concession.servicesSubTypes).toEqual([]);
        });

        it("clears the subject back to unset on a draft under Приложение № 4", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(
                    annex4({
                        concessionSubjectType: ConcessionSubjectType.Services,
                        servicesSubTypes: ["business"],
                    }),
                ),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType: null,
                        constructionSubTypes: [],
                        servicesSubTypes: [],
                    },
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBeNull();
            expect(concession.servicesSubTypes).toEqual([]);
        });

        it("leaves the subject copied from the procedure untouched when no subject is sent", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
            expect(concession.servicesSubTypes).toEqual(["business"]);
        });

        it("accepts a sub-type change inside an amendment under Приложение № 4", () => {
            // Arrange
            const amendmentResult = buildOpenConcession(
                annex4({
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: ["business"],
                }),
            ).createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;
            const servicesSubTypes = ["business", "social_annex3"];

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType: ConcessionSubjectType.Services,
                        constructionSubTypes: [],
                        servicesSubTypes,
                    },
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(amendment.servicesSubTypes).toEqual(servicesSubTypes);
        });

        it("records a changed subject on a draft migrated without its legacy procedure subject", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: true,
                    hasLegacyProcedureSubject: true,
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: ["business"],
                }),
            );
            const constructionSubTypes = ["new_build"];

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType:
                            ConcessionSubjectType.Construction,
                        constructionSubTypes,
                        servicesSubTypes: [],
                    },
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Construction,
            );
            expect(concession.constructionSubTypes).toEqual(
                constructionSubTypes,
            );
            expect(concession.servicesSubTypes).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects a legacy subject on a draft migrated without its legacy procedure subject", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: true,
                    hasLegacyProcedureSubject: true,
                    concessionSubjectType: null,
                }),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType:
                            ConcessionSubjectType.LegacyConstructionZk2006,
                        constructionSubTypes: [],
                        servicesSubTypes: [],
                    },
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
            expect(concession.concessionSubjectType).toBeNull();
        });

        it.each([
            [
                "procedure-born",
                {
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: true,
                },
            ],
            ["special-law", { law: ConcessionLaw.Zuchk }],
        ] as const)(
            "refuses a subject on a %s concession and changes nothing",
            (_label, props) => {
                // Arrange
                const concession = new Concession(buildConcessionProps(props));
                const subjectType = concession.concessionSubjectType;

                // Act
                const result = concession.updateConcessionBasicData(
                    buildBasicDataInput({
                        subject: {
                            concessionSubjectType:
                                ConcessionSubjectType.Construction,
                            constructionSubTypes: ["new_build"],
                            servicesSubTypes: [],
                        },
                    }),
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(concession.concessionSubjectType).toBe(subjectType);
            },
        );

        it("refuses a subject change inside an amendment under Приложение № 4", () => {
            // Arrange
            const amendmentResult = buildOpenConcession(
                annex4({
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: ["business"],
                }),
            ).createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType:
                            ConcessionSubjectType.Construction,
                        constructionSubTypes: ["new_build"],
                        servicesSubTypes: [],
                    },
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(amendment.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
        });

        it.each([[["unknown"]], [["new_build", "new_build"]]])(
            "rejects the works sub-types %j",
            (constructionSubTypes) => {
                // Arrange
                const concession = new Concession(
                    buildConcessionProps(annex4()),
                );

                // Act
                const result = concession.updateConcessionBasicData(
                    buildBasicDataInput({
                        subject: {
                            concessionSubjectType:
                                ConcessionSubjectType.Construction,
                            constructionSubTypes,
                            servicesSubTypes: [],
                        },
                    }),
                );

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["constructionSubTypes"]],
                });
            },
        );
    });

    describe("failure", () => {
        it("rejects a services subtype outside the registry list", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(annex4()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType: ConcessionSubjectType.Services,
                        constructionSubTypes: [],
                        servicesSubTypes: ["NOT_A_SERVICES_SUBTYPE"],
                    },
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["servicesSubTypes"]],
            });
        });
    });
});

const lockedServicesSubTypes = ["business", "social_annex3"];
const subjectLocked = { isSubjectLocked: true };

function buildLockedAnnex4Draft(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession(
        buildConcessionProps(
            annex4({
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: lockedServicesSubTypes,
                ...overrides,
            }),
        ),
    );
}

describe("Concession.updateConcessionBasicData while an award notice locks the subject", () => {
    describe("success", () => {
        it("accepts the same sub-types sent in a different order under Приложение № 4", () => {
            // Arrange
            const concession = buildLockedAnnex4Draft();
            const reorderedSubTypes = [...lockedServicesSubTypes].reverse();

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType: ConcessionSubjectType.Services,
                        constructionSubTypes: [],
                        servicesSubTypes: reorderedSubTypes,
                    },
                }),
                subjectLocked,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
            expect(concession.servicesSubTypes).toEqual(reorderedSubTypes);
        });

        it("accepts every other field alongside the unchanged subject under Приложение № 4", () => {
            // Arrange
            const concession = buildLockedAnnex4Draft();
            const input = buildBasicDataInput({
                subject: {
                    concessionSubjectType: ConcessionSubjectType.Services,
                    constructionSubTypes: [],
                    servicesSubTypes: lockedServicesSubTypes,
                },
                awardDecisionNumber,
                awardDecisionDate,
                estimatedValueEur,
                economicActivities,
            });

            // Act
            const result = concession.updateConcessionBasicData(
                input,
                subjectLocked,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionName).toBe(input.concessionName);
            expect(concession.contractValueEur).toBe(input.contractValueEur);
            expect(concession.contractSignedOn).toEqual(input.contractSignedOn);
            expect(concession.contractStartsOn).toEqual(input.contractStartsOn);
            expect(concession.contractDurationMonths).toBe(
                input.contractDurationMonths,
            );
            expect(concession.subjectShortDescription).toBe(
                input.subjectShortDescription,
            );
            expect(concession.objectShortDescription).toBe(
                input.objectShortDescription,
            );
            expect(concession.concessionTerritory).toBe(
                input.concessionTerritory,
            );
            expect(concession.placesOfPerformance).toEqual(
                input.placesOfPerformance,
            );
            expect(concession.awardDecisionNumber).toBe(awardDecisionNumber);
            expect(concession.awardDecisionDate).toEqual(awardDecisionDate);
            expect(concession.estimatedValueEur).toBe(estimatedValueEur);
            expect(concession.economicActivities).toEqual(economicActivities);
            expect(concession.concessionaireName).toBe(
                input.concessionaireName,
            );
            expect(concession.concessionaireRegistrationData).toBe(
                input.concessionaireRegistrationData,
            );
            expect(concession.concessionaireNationality).toBe(
                input.concessionaireNationality,
            );
            expect(concession.concessionaireIsGroup).toBe(
                input.concessionaireIsGroup,
            );
            expect(concession.servicesSubTypes).toEqual(lockedServicesSubTypes);
        });
    });

    describe("failure", () => {
        it.each<[string, Partial<ConcessionProps>, ConcessionSubjectInput]>([
            [
                "subject type",
                {},
                {
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    constructionSubTypes: ["new_build"],
                    servicesSubTypes: [],
                },
            ],
            [
                "services sub-types set",
                {},
                {
                    concessionSubjectType: ConcessionSubjectType.Services,
                    constructionSubTypes: [],
                    servicesSubTypes: ["business"],
                },
            ],
            [
                "construction sub-types set",
                {
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    constructionSubTypes: ["new_build"],
                    servicesSubTypes: [],
                },
                {
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    constructionSubTypes: ["new_build", "business"],
                    servicesSubTypes: [],
                },
            ],
        ])(
            "refuses a changed %s under Приложение № 4 and changes nothing",
            (_label, storedSubject, sentSubject) => {
                // Arrange
                const concession = buildLockedAnnex4Draft(storedSubject);
                const subjectType = concession.concessionSubjectType;
                const constructionSubTypes = [
                    ...concession.constructionSubTypes,
                ];
                const servicesSubTypes = [...concession.servicesSubTypes];

                // Act
                const result = concession.updateConcessionBasicData(
                    buildBasicDataInput({ subject: sentSubject }),
                    subjectLocked,
                );

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.concessions.errors.subjectLockedByAwardNotice,
                );
                expect(concession.concessionSubjectType).toBe(subjectType);
                expect(concession.constructionSubTypes).toEqual(
                    constructionSubTypes,
                );
                expect(concession.servicesSubTypes).toEqual(servicesSubTypes);
            },
        );

        it("refuses a subject on a procedure-born concession, whose subject is not chosen", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps({
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: true,
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: lockedServicesSubTypes,
                }),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType: ConcessionSubjectType.Services,
                        constructionSubTypes: [],
                        servicesSubTypes: lockedServicesSubTypes,
                    },
                }),
                subjectLocked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.subjectTypeNotEditable,
            );
            expect(concession.servicesSubTypes).toEqual(lockedServicesSubTypes);
        });
    });
});

describe("Concession under Приложение № 4 through its lifecycle", () => {
    describe("success", () => {
        it("copies the origin onto an amendment", () => {
            // Arrange
            const concession = buildOpenConcession(
                annex4({
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: ["business"],
                }),
            );

            // Act
            const result = concession.createAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendment.origin).toBe(
                ConcessionOrigin.Annex4Exception,
            );
            expect(result.value.amendment.procedureId).toBeNull();
        });

        it("merges the sub-types of an applied amendment but never the subject", () => {
            // Arrange
            const original = buildOpenConcession(
                annex4({
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: ["business"],
                }),
            );
            const amendmentResult = original.createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;
            const servicesSubTypes = ["social_annex3"];
            expectSuccessResult(
                amendment.updateConcessionBasicData(
                    buildBasicDataInput({
                        subject: {
                            concessionSubjectType:
                                ConcessionSubjectType.Services,
                            constructionSubTypes: [],
                            servicesSubTypes,
                        },
                    }),
                ),
            );

            // Act
            const result = original.applyAmendment(amendment, appliedAt);

            // Assert
            expectSuccessResult(result);
            expect(original.servicesSubTypes).toEqual(servicesSubTypes);
            expect(original.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
        });

        it.each([
            {
                concedentType: "state",
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Construction,
                subTypes: { constructionSubTypes: ["new_build"] },
                expected: "2118-371/11.07.2026",
            },
            {
                concedentType: "municipal",
                isAboveEuropeanThreshold: false,
                concessionSubjectType: ConcessionSubjectType.Services,
                subTypes: { servicesSubTypes: ["business"] },
                expected: "2227-371/11.07.2026",
            },
        ])(
            "mints the Lot ID $expected from the chosen subject and the threshold",
            ({
                concedentType,
                isAboveEuropeanThreshold,
                concessionSubjectType,
                subTypes,
                expected,
            }) => {
                // Arrange
                const concession = buildPendingPublicationConcession(
                    annex4({
                        isAboveEuropeanThreshold,
                        concessionSubjectType,
                        ...subTypes,
                    }),
                );

                // Act
                const result = concession.open({
                    concedentType,
                    sequence,
                    publishedAt,
                });

                // Assert
                expectSuccessResult(result);
                expect(concession.publicationNumber).toBe(expected);
            },
        );
    });

    describe("failure", () => {
        it("reports a missing subject at publication", () => {
            // Arrange
            const concession = new Concession(buildPublishableProps(annex4()));

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
        });

        it("reports a missing main CPV code at publication, which the Формуляр binds as required", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    annex4({
                        concessionSubjectType: ConcessionSubjectType.Services,
                        servicesSubTypes: ["business"],
                        mainCpvCode: null,
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["mainCpvCode"]],
            });
        });

        it("refuses to mint a Lot ID without a subject rather than emit a wrong digit", () => {
            // Arrange
            const concession = buildPendingPublicationConcession(annex4());

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence,
                publishedAt,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(concession.publicationNumber).toBeNull();
        });
    });
});

// A concession carried over from the previous registry. Only the migration sets
// the flag, so it is reconstituted rather than created.
function migrated(
    overrides: Partial<ConcessionProps> = {},
): Partial<ConcessionProps> {
    return { isMigrated: true, ...overrides };
}

const otherExplanation = "Определен по реда на отменения закон";
const legacyPublicationNumber = "D-000421";

describe("Concession.isAwardedParticipantRankRequired", () => {
    describe("success", () => {
        it.each<[string, Partial<ConcessionProps>]>([
            ["a procedure-born ЗК", zk()],
            [
                "a migrated ЗК whose procedure the previous registry does not hold",
                zk(
                    migrated({
                        origin: ConcessionOrigin.LegacyProcedure,
                        procedureId: null,
                    }),
                ),
            ],
        ])("returns true for %s concession", (_label, props) => {
            // Arrange
            const concession = new Concession(buildConcessionProps(props));

            // Act
            const isRequired = concession.isAwardedParticipantRankRequired;

            // Assert
            expect(isRequired).toBe(true);
        });

        it.each<[string, Partial<ConcessionProps>]>([
            [
                "a ЗВ",
                {
                    law: ConcessionLaw.Zv,
                    concessionSubjectType: ConcessionSubjectType.MineralWater,
                },
            ],
            ["a ЗУЧК", { law: ConcessionLaw.Zuchk }],
            ["a migrated ЗУЧК", migrated({ law: ConcessionLaw.Zuchk })],
            [
                "a ЗПБ",
                {
                    law: ConcessionLaw.Zpb,
                    concessionSubjectType:
                        ConcessionSubjectType.UndergroundResources,
                },
            ],
            ["an Приложение № 4", annex4()],
        ])("returns false for %s concession", (_label, props) => {
            // Arrange
            const concession = new Concession(buildConcessionProps(props));

            // Act
            const isRequired = concession.isAwardedParticipantRankRequired;

            // Assert
            expect(isRequired).toBe(false);
        });
    });
});

describe("Concession.validateForPublication with the awarded participant rank", () => {
    describe("success", () => {
        it.each(specialLaws)(
            "accepts a %s concession that leaves the awarded participant unstated",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = new Concession(
                    buildPublishableProps({
                        law,
                        concessionSubjectType,
                        awardedParticipantRank: null,
                    }),
                );

                // Act
                const result = concession.validateForPublication();

                // Assert
                expectSuccessResult(result);
            },
        );

        it("accepts a concession under Приложение № 4 that leaves the awarded participant unstated", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    annex4({
                        concessionSubjectType: ConcessionSubjectType.Services,
                        servicesSubTypes: ["business"],
                        mainCpvCode: cpvCodes.all[0].id,
                        awardedParticipantRank: null,
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each<[string, Partial<ConcessionProps>]>([
            [
                "a procedure-born ЗК",
                {
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: true,
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: ["business"],
                },
            ],
            [
                "a migrated ЗК whose procedure the previous registry does not hold",
                zk(
                    migrated({
                        origin: ConcessionOrigin.LegacyProcedure,
                        procedureId: null,
                    }),
                ),
            ],
        ])(
            "requires the awarded participant on %s concession",
            (_label, props) => {
                // Arrange
                const concession = new Concession(
                    buildPublishableProps({
                        ...props,
                        awardedParticipantRank: null,
                    }),
                );

                // Act
                const result = concession.validateForPublication();

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["awardedParticipantRank"]],
                });
            },
        );
    });
});

describe("Concession.updateConcessionBasicData with the awarded participant rank", () => {
    describe("success", () => {
        it("records «Друго» and its explanation on a migrated concession", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(zk(migrated())),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    awardedParticipantRank: AwardedParticipantRank.Other,
                    awardedParticipantRankOtherExplanation: otherExplanation,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.awardedParticipantRank).toBe(
                AwardedParticipantRank.Other,
            );
            expect(concession.awardedParticipantRankOtherExplanation).toBe(
                otherExplanation,
            );
        });

        it("clears a previous explanation when the first-ranked participant is chosen", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(
                    zk(
                        migrated({
                            awardedParticipantRank:
                                AwardedParticipantRank.Other,
                            awardedParticipantRankOtherExplanation:
                                otherExplanation,
                        }),
                    ),
                ),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    awardedParticipantRank: AwardedParticipantRank.FirstRanked,
                    awardedParticipantRankOtherExplanation: otherExplanation,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.awardedParticipantRank).toBe(
                AwardedParticipantRank.FirstRanked,
            );
            expect(
                concession.awardedParticipantRankOtherExplanation,
            ).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects «Друго» on a concession that was not migrated", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    awardedParticipantRank: AwardedParticipantRank.Other,
                    awardedParticipantRankOtherExplanation: otherExplanation,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipantRank"]],
            });
            expect(concession.awardedParticipantRank).toBeNull();
        });

        it("requires the explanation beside «Друго» on a migrated concession", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(zk(migrated())),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    awardedParticipantRank: AwardedParticipantRank.Other,
                    awardedParticipantRankOtherExplanation: null,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipantRankOtherExplanation"]],
            });
        });

        it("rejects an explanation longer than 500 characters", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(zk(migrated())),
            );
            const explanation = "А".repeat(StringType.Text500 + 1);

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    awardedParticipantRank: AwardedParticipantRank.Other,
                    awardedParticipantRankOtherExplanation: explanation,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["awardedParticipantRankOtherExplanation"]],
            });
        });
    });
});

describe("Concession.validateForPublication on a migrated concession", () => {
    describe("success", () => {
        it("accepts a migrated ЗК concession that states neither the term nor the EU funding", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    zk(
                        migrated({
                            contractDurationMonths: null,
                            euFundedProject: null,
                        }),
                    ),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });

        it("accepts a migrated concession under Приложение № 4 without a main CPV code", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    annex4(
                        migrated({
                            concessionSubjectType:
                                ConcessionSubjectType.Services,
                            servicesSubTypes: ["business"],
                            mainCpvCode: null,
                        }),
                    ),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("still requires the term and the EU funding of a ЗК concession that was not migrated", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    zk({
                        contractDurationMonths: null,
                        euFundedProject: null,
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractDurationMonths"], ["euFundedProject"]],
            });
        });
    });
});

describe("Concession.updateConcessionBasicData with a legacy subject", () => {
    describe("success", () => {
        it("keeps the legacy subject of a migrated concession under Приложение № 4, which publishes with no sub-types", () => {
            // Arrange
            const mainCpvCode = cpvCodes.all[0].id;
            const concessionSubjectType =
                ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995;
            const concession = new Concession(
                buildPublishableProps(
                    annex4(
                        migrated({
                            publicationNumber: legacyPublicationNumber,
                            mainCpvCode,
                            concessionSubjectType,
                            constructionSubTypes: [],
                            servicesSubTypes: [],
                        }),
                    ),
                ),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    awardDecisionNumber,
                    awardDecisionDate,
                    estimatedValueEur,
                    economicActivities,
                    euFundedProject: false,
                    mainCpvCode,
                    subject: {
                        concessionSubjectType,
                        constructionSubTypes: [],
                        servicesSubTypes: [],
                    },
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                concessionSubjectType,
            );
            expectSuccessResult(concession.validateForPublication());
        });

        it("switches a migrated concession to a different legacy subject, clearing its sub-types", () => {
            // Arrange
            const concessionSubjectType =
                ConcessionSubjectType.LegacyServicesZk2006;
            const concession = new Concession(
                buildConcessionProps(
                    annex4(
                        migrated({
                            publicationNumber: legacyPublicationNumber,
                            concessionSubjectType:
                                ConcessionSubjectType.Services,
                            servicesSubTypes: ["business"],
                        }),
                    ),
                ),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType,
                        constructionSubTypes: [],
                        servicesSubTypes: ["business"],
                    },
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concessionSubjectType).toBe(
                concessionSubjectType,
            );
            expect(concession.servicesSubTypes).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects a legacy subject on a migrated draft without a Lot ID, which opening could not number", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(annex4(migrated())),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType:
                            ConcessionSubjectType.LegacyUseZk2018,
                        constructionSubTypes: [],
                        servicesSubTypes: [],
                    },
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
            expect(concession.concessionSubjectType).toBeNull();
        });

        it("rejects a legacy subject on a concession under Приложение № 4 that was not migrated", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(annex4()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    subject: {
                        concessionSubjectType:
                            ConcessionSubjectType.LegacyUseZk2018,
                        constructionSubTypes: [],
                        servicesSubTypes: [],
                    },
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionSubjectType"]],
            });
            expect(concession.concessionSubjectType).toBeNull();
        });
    });
});

describe("Concession.createAmendment of a migrated concession", () => {
    describe("success", () => {
        it("copies the euro amounts without their BGN originals", () => {
            // Arrange
            const service = {
                key: "019ee082-1de6-7000-a92b-01af505a2bc9",
                name: "Почистване на плажа",
                cpvCode: "90910000-9",
                priceEur: 5_112.92,
                priceBgn: 10_000,
            };
            const original = buildOpenConcession(
                migrated({
                    basicDataEnrichedAt: enrichedAt,
                    estimatedValueEur: 511_291.88,
                    estimatedValueBgn: 1_000_000,
                    investmentProgramAmountEur: 51_129.19,
                    investmentProgramAmountBgn: 100_000,
                    minimumConcessionRemunerationEur: 5_112.92,
                    minimumConcessionRemunerationBgn: 10_000,
                    concessionPaymentsEur: 2_556.46,
                    concessionPaymentsBgn: 5_000,
                    contractValueEur: 1_022_583.76,
                    contractValueBgn: 2_000_000,
                    services: [service],
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.estimatedValueEur).toBe(
                original.estimatedValueEur,
            );
            expect(amendment.investmentProgramAmountEur).toBe(
                original.investmentProgramAmountEur,
            );
            expect(amendment.minimumConcessionRemunerationEur).toBe(
                original.minimumConcessionRemunerationEur,
            );
            expect(amendment.concessionPaymentsEur).toBe(
                original.concessionPaymentsEur,
            );
            expect(amendment.contractValueEur).toBe(original.contractValueEur);
            expect(amendment.estimatedValueBgn).toBeNull();
            expect(amendment.investmentProgramAmountBgn).toBeNull();
            expect(amendment.minimumConcessionRemunerationBgn).toBeNull();
            expect(amendment.concessionPaymentsBgn).toBeNull();
            expect(amendment.contractValueBgn).toBeNull();
            expect(amendment.services).toEqual([
                {
                    key: service.key,
                    name: service.name,
                    cpvCode: service.cpvCode,
                    priceEur: service.priceEur,
                },
            ]);
        });

        it("keeps the legacy OJ S number", () => {
            // Arrange
            const legacyOjsNumber = "2025/S 123-456789";
            const original = buildOpenConcession(
                migrated({ legacyOjsNumber, basicDataEnrichedAt: enrichedAt }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendment.legacyOjsNumber).toBe(
                legacyOjsNumber,
            );
        });

        it("copies the migrated flag, the awarded participant and its explanation", () => {
            // Arrange
            const original = buildOpenConcession(
                migrated({
                    basicDataEnrichedAt: enrichedAt,
                    awardedParticipantRank: AwardedParticipantRank.Other,
                    awardedParticipantRankOtherExplanation: otherExplanation,
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.isMigrated).toBe(true);
            expect(amendment.awardedParticipantRank).toBe(
                AwardedParticipantRank.Other,
            );
            expect(amendment.awardedParticipantRankOtherExplanation).toBe(
                otherExplanation,
            );
        });
    });
});

describe("Concession.applyAmendment with the awarded participant rank", () => {
    describe("success", () => {
        it("merges the awarded participant and its explanation", () => {
            // Arrange
            const original = buildOpenConcession(
                zk(migrated({ basicDataEnrichedAt: enrichedAt })),
            );
            const amendmentResult = original.createAmendment();
            expectSuccessResult(amendmentResult);
            const { amendment } = amendmentResult.value;
            expectSuccessResult(
                amendment.updateConcessionBasicData(
                    buildBasicDataInput({
                        awardedParticipantRank: AwardedParticipantRank.Other,
                        awardedParticipantRankOtherExplanation:
                            otherExplanation,
                    }),
                ),
            );

            // Act
            const result = original.applyAmendment(amendment, appliedAt);

            // Assert
            expectSuccessResult(result);
            expect(original.awardedParticipantRank).toBe(
                AwardedParticipantRank.Other,
            );
            expect(original.awardedParticipantRankOtherExplanation).toBe(
                otherExplanation,
            );
        });
    });
});

describe("Concession.applyAmendment", () => {
    describe("success", () => {
        it.each(specialLaws)(
            "merges only the name and the point on the map back onto a %s concession",
            (law, concessionSubjectType) => {
                // Arrange
                const original = buildOpenConcession({
                    law,
                    concessionSubjectType,
                });
                const amendedName = "Концесия за морски плаж Северен";
                const amendedGeoLat = 43.2;
                const amendedGeoLng = 28.01;
                const amendment = new Concession(
                    buildPublishableProps({
                        id: originalConcessionId,
                        law,
                        concessionSubjectType,
                        amendmentOfConcessionId: original.id,
                        concessionName: amendedName,
                        geoLat: amendedGeoLat,
                        geoLng: amendedGeoLng,
                        contractValueEur: contractValueEur + 1,
                        contractDurationMonths: contractDurationMonths + 12,
                        concessionaireName: "Друг концесионер ЕООД",
                        awardDecisionNumber: "РД-02-14-9999",
                        placesOfPerformance: [],
                        economicActivities: [],
                    }),
                );

                // Act
                const result = original.applyAmendment(amendment, appliedAt);

                // Assert
                expectSuccessResult(result);
                expect(original.concessionName).toBe(amendedName);
                expect(original.geoLat).toBe(amendedGeoLat);
                expect(original.geoLng).toBe(amendedGeoLng);
                expect(original.contractValueEur).toBe(contractValueEur);
                expect(original.contractDurationMonths).toBe(
                    contractDurationMonths,
                );
                expect(original.concessionaireName).toBe(concessionaireName);
                expect(original.awardDecisionNumber).toBe(awardDecisionNumber);
                expect(original.placesOfPerformance).toEqual([
                    placeOfPerformance,
                ]);
                expect(original.economicActivities).toEqual(economicActivities);
                expect(original.status).toBe(ConcessionStatus.Open);
            },
        );
    });

    describe("failure", () => {
        it("refuses an amendment that amends a different concession", () => {
            // Arrange
            const original = buildOpenConcession();
            const amendmentOfAnother = new Concession(
                buildConcessionProps({
                    amendmentOfConcessionId:
                        "55555555-5555-7555-8555-555555555555",
                }),
            );

            // Act
            const result = original.applyAmendment(
                amendmentOfAnother,
                appliedAt,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("Concession concedent names", () => {
    const renamedPartners = [
        jointConcedents[0],
        {
            organizationId: jointConcedentOrganizationIds[1],
            concedentName: "Кмет на община Созопол",
        },
    ];

    describe("success", () => {
        it("starts a procedure-born concession with the names its procedure was run under", () => {
            // Arrange
            const seed = buildProcedureSeed({
                concedentName: "Министър на туризма",
                jointConcedents,
            });

            // Act
            const result = Concession.createFromProcedure(seed);

            // Assert
            expectSuccessResult(result);
            const { concession } = result.value;
            expect(concession.concedentName).toBe("Министър на туризма");
            expect(concession.jointConcedents).toEqual(jointConcedents);
        });

        it("stores the trimmed concedent name of a special-law concession", () => {
            // Act
            const result = Concession.create({
                concedentOrganizationId,
                law: ConcessionLaw.Zuchk,
                concessionName,
                concedentName: "  Кмет на община Несебър  ",
                concedentType: ConcedentType.State,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.concedentName).toBe(
                "Кмет на община Несебър",
            );
            expect(result.value.concession.jointConcedents).toEqual([]);
        });

        it("stores the concedent name of a concession under Приложение № 4", () => {
            // Act
            const result = Concession.createAnnex4Exception({
                concedentOrganizationId,
                concessionName,
                concedentName: "Министър на културата",
                isAboveEuropeanThreshold: false,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.concession.concedentName).toBe(
                "Министър на културата",
            );
        });

        it("copies the names onto an amendment", () => {
            // Arrange
            const original = buildOpenConcession(
                zk({ concedentName: "Министър на туризма", jointConcedents }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.concedentName).toBe("Министър на туризма");
            expect(amendment.jointConcedents).toEqual(jointConcedents);
        });

        it("renames the concedent and a partner in the basic data of a draft", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(zk({ jointConcedents })),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({
                    concedentName: " Министър на туризма ",
                    jointConcedentNames: renamedPartners,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.concedentName).toBe("Министър на туризма");
            expect(concession.jointConcedents).toEqual(renamedPartners);
        });

        it("renames the concedent of a special-law concession", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps());

            // Act
            const result = concession.updateSpecialLawBasicData({
                concessionName,
                concedentName: " Кмет на община Несебър ",
                geoLat: 42.5,
                geoLng: 27.47,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.concedentName).toBe("Кмет на община Несебър");
        });

        it("applies an amendment's concedent and partner names back onto a ЗК original", () => {
            // Arrange
            const original = buildOpenConcession(
                zk({ concedentName: "Министър на туризма", jointConcedents }),
            );
            const amendment = new Concession(
                buildPublishableProps(
                    zk({
                        id: originalConcessionId,
                        amendmentOfConcessionId: original.id,
                        concedentName: "Министър на икономиката",
                        jointConcedents: renamedPartners,
                    }),
                ),
            );

            // Act
            const result = original.applyAmendment(amendment, appliedAt);

            // Assert
            expectSuccessResult(result);
            expect(original.concedentName).toBe("Министър на икономиката");
            expect(original.jointConcedents).toEqual(renamedPartners);
        });

        it.each(specialLaws)(
            "applies an amendment's concedent name back onto a %s original",
            (law, concessionSubjectType) => {
                // Arrange
                const original = buildOpenConcession({
                    law,
                    concessionSubjectType,
                    concedentName: "Кмет на община Варна",
                });
                const amendment = new Concession(
                    buildPublishableProps({
                        id: originalConcessionId,
                        law,
                        concessionSubjectType,
                        amendmentOfConcessionId: original.id,
                        concedentName: "Кмет на община Несебър",
                    }),
                );

                // Act
                const result = original.applyAmendment(amendment, appliedAt);

                // Assert
                expectSuccessResult(result);
                expect(original.concedentName).toBe("Кмет на община Несебър");
            },
        );
    });

    describe("failure", () => {
        it.each([
            { label: "blank", concedentName: "  " },
            { label: "too long", concedentName: "x".repeat(101) },
        ])(
            "refuses publication with a $label concedent name",
            ({ concedentName }) => {
                // Arrange
                const concession = new Concession(
                    buildPublishableProps({ concedentName }),
                );

                // Act
                const result = concession.validateForPublication();

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["concedentName"]],
                });
            },
        );

        it("refuses publication with a blank partner name", () => {
            // Arrange
            const concession = new Concession(
                buildPublishableProps(
                    zk({
                        jointConcedents: [
                            jointConcedents[0],
                            {
                                organizationId:
                                    jointConcedentOrganizationIds[1],
                                concedentName: "",
                            },
                        ],
                    }),
                ),
            );

            // Act
            const result = concession.validateForPublication();

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["jointConcedentNames", "1", "concedentName"]],
            });
        });

        it.each([
            {
                label: "an unknown partner",
                names: [
                    jointConcedents[0],
                    {
                        organizationId: "55555555-5555-7555-8555-555555555555",
                        concedentName: "Чужд",
                    },
                ],
            },
            { label: "a missing partner", names: [jointConcedents[0]] },
        ])("refuses a basic-data save naming $label", ({ names }) => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(zk({ jointConcedents })),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({ jointConcedentNames: names }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["jointConcedentNames"]],
            });
            expect(concession.jointConcedents).toEqual(jointConcedents);
        });
    });
});

const initialContractDurationMonths = 120;
const maxExtendedContractDurationMonths = 160;

// An amendment of a ЗК concession that opened with a 120-month term, so the
// one-third extension limit allows at most 160 months.
function buildZkAmendment(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession(
        buildPublishableProps(
            zk({
                procedureId: null,
                amendmentOfConcessionId: originalConcessionId,
                initialContractDurationMonths,
                contractDurationMonths: initialContractDurationMonths,
                ...overrides,
            }),
        ),
    );
}

function termExtensionExceededKeyword(initial: number, max: number): string {
    return `${keywords.concessions.errors.contractTermExtensionExceeded}|initial:${initial}|max:${max}`;
}

describe("Concession.open recording the initial term", () => {
    describe("success", () => {
        it("records the term a ЗК concession opens with as its initial term", () => {
            // Arrange
            const concession = buildPendingPublicationConcession(
                zk({ contractDurationMonths: 240 }),
            );

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence,
                publishedAt,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.initialContractDurationMonths).toBe(240);
        });

        it("keeps an initial term already recorded", () => {
            // Arrange
            const concession = buildPendingPublicationConcession(
                zk({
                    contractDurationMonths: 240,
                    initialContractDurationMonths: 180,
                }),
            );

            // Act
            const result = concession.open({
                concedentType: "state",
                sequence,
                publishedAt,
            });

            // Assert
            expectSuccessResult(result);
            expect(concession.initialContractDurationMonths).toBe(180);
        });

        it.each(specialLaws)(
            "leaves the initial term empty on a %s concession",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = buildPendingPublicationConcession({
                    law,
                    concessionSubjectType,
                });

                // Act
                const result = concession.open({
                    concedentType: "state",
                    sequence,
                    publishedAt,
                });

                // Assert
                expectSuccessResult(result);
                expect(concession.initialContractDurationMonths).toBeNull();
            },
        );
    });
});

describe("Concession.createAmendment with the initial term", () => {
    describe("success", () => {
        it("copies the initial term onto the amendment", () => {
            // Arrange
            const original = buildOpenConcession(
                zk({
                    contractDurationMonths: 150,
                    initialContractDurationMonths,
                }),
            );

            // Act
            const result = original.createAmendment();

            // Assert
            expectSuccessResult(result);
            expect(result.value.amendment.initialContractDurationMonths).toBe(
                initialContractDurationMonths,
            );
        });
    });
});

describe("Concession.applyAmendment with the initial term", () => {
    describe("success", () => {
        it("merges the extended term back but keeps the original's initial term", () => {
            // Arrange
            const original = buildOpenConcession(
                zk({
                    id: originalConcessionId,
                    contractDurationMonths: initialContractDurationMonths,
                    initialContractDurationMonths,
                }),
            );
            const amendment = buildZkAmendment({
                contractDurationMonths: maxExtendedContractDurationMonths,
                initialContractDurationMonths: 999,
            });

            // Act
            const result = original.applyAmendment(amendment, appliedAt);

            // Assert
            expectSuccessResult(result);
            expect(original.contractDurationMonths).toBe(
                maxExtendedContractDurationMonths,
            );
            expect(original.initialContractDurationMonths).toBe(
                initialContractDurationMonths,
            );
        });
    });
});

describe("Concession.contractTermLimit", () => {
    describe("success", () => {
        it("allows the initial term plus a third of it, rounded down", () => {
            // Arrange
            const amendment = buildZkAmendment({
                initialContractDurationMonths: 100,
            });

            // Act
            const limit = amendment.contractTermLimit(100);

            // Assert
            expect(limit).toEqual({ initialMonths: 100, maxMonths: 133 });
        });

        it("allows the original's current term when it is already above the limit", () => {
            // Arrange
            const amendment = buildZkAmendment();

            // Act
            const limit = amendment.contractTermLimit(200);

            // Assert
            expect(limit).toEqual({
                initialMonths: initialContractDurationMonths,
                maxMonths: 200,
            });
        });

        it("applies no limit to a concession that is not an amendment", () => {
            // Arrange
            const concession = buildOpenConcession(
                zk({ initialContractDurationMonths }),
            );

            // Act
            const limit = concession.contractTermLimit(null);

            // Assert
            expect(limit).toBeNull();
        });

        it("applies no limit to an amendment without a recorded initial term", () => {
            // Arrange
            const amendment = buildZkAmendment({
                initialContractDurationMonths: null,
            });

            // Act
            const limit = amendment.contractTermLimit(
                initialContractDurationMonths,
            );

            // Assert
            expect(limit).toBeNull();
        });
    });
});

describe("Concession.updateConcessionBasicData on an amendment's term", () => {
    describe("success", () => {
        it.each([
            {
                label: "extends the term up to the limit",
                amendedMonths: maxExtendedContractDurationMonths,
            },
            { label: "shortens the term", amendedMonths: 60 },
        ])("$label", ({ amendedMonths }) => {
            // Arrange
            const amendment = buildZkAmendment();

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: amendedMonths }),
                {
                    originalContractDurationMonths:
                        initialContractDurationMonths,
                },
            );

            // Assert
            expectSuccessResult(result);
            expect(amendment.contractDurationMonths).toBe(amendedMonths);
        });

        it("extends a 420-month term past 420 months, up to 560", () => {
            // Arrange
            const amendment = buildZkAmendment({
                initialContractDurationMonths: 420,
                contractDurationMonths: 420,
            });

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: 560 }),
                { originalContractDurationMonths: 420 },
            );

            // Assert
            expectSuccessResult(result);
            expect(amendment.contractDurationMonths).toBe(560);
        });

        it("keeps a migrated term already above the limit", () => {
            // Arrange
            const amendment = buildZkAmendment({ contractDurationMonths: 200 });

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: 200 }),
                { originalContractDurationMonths: 200 },
            );

            // Assert
            expectSuccessResult(result);
            expect(amendment.contractDurationMonths).toBe(200);
        });
    });

    describe("failure", () => {
        it("refuses a term above the initial term plus a third", () => {
            // Arrange
            const amendment = buildZkAmendment();

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({
                    contractDurationMonths:
                        maxExtendedContractDurationMonths + 1,
                }),
                {
                    originalContractDurationMonths:
                        initialContractDurationMonths,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues).toEqual([
                {
                    path: ["contractDurationMonths"],
                    messageKeyword: termExtensionExceededKeyword(
                        initialContractDurationMonths,
                        maxExtendedContractDurationMonths,
                    ),
                },
            ]);
            expect(amendment.contractDurationMonths).toBe(
                initialContractDurationMonths,
            );
        });

        it("refuses to raise a migrated term already above the limit", () => {
            // Arrange
            const amendment = buildZkAmendment({ contractDurationMonths: 200 });

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: 201 }),
                { originalContractDurationMonths: 200 },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                termExtensionExceededKeyword(
                    initialContractDurationMonths,
                    200,
                ),
            );
        });

        it("refuses to raise the term when the caller does not supply the original's term", () => {
            // Arrange
            const amendment = buildZkAmendment({ contractDurationMonths: 200 });

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: 200 }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                termExtensionExceededKeyword(
                    initialContractDurationMonths,
                    maxExtendedContractDurationMonths,
                ),
            );
        });

        it("refuses a term above 420 months on a draft that is not an amendment", () => {
            // Arrange
            const concession = new Concession(buildConcessionProps(zk()));

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: 421 }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractDurationMonths"]],
            });
            expect(result.error.messageKeyword).not.toContain(
                keywords.concessions.errors.contractTermExtensionExceeded,
            );
        });
    });
});

describe("Concession.validateForPublication on an amendment's term", () => {
    describe("success", () => {
        it("passes an extended term within the limit", () => {
            // Arrange
            const amendment = buildZkAmendment({
                contractDurationMonths: maxExtendedContractDurationMonths,
            });

            // Act
            const result = amendment.validateForPublication({
                originalContractDurationMonths: initialContractDurationMonths,
            });

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses to begin publishing a term above the limit", () => {
            // Arrange
            const amendment = buildZkAmendment({
                contractDurationMonths: maxExtendedContractDurationMonths + 1,
            });

            // Act
            const result = amendment.beginPublication({
                originalContractDurationMonths: initialContractDurationMonths,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractDurationMonths"]],
            });
            expect(amendment.status).toBe(ConcessionStatus.Draft);
        });
    });
});

describe("Concession term of a migrated concession", () => {
    describe("success", () => {
        it.each([
            {
                label: "a legacy term stated above 420 months from the start",
                initialMonths: 552,
                enrichedMonths: 552,
            },
            {
                label: "a term above the initial term plus a third",
                initialMonths: 120,
                enrichedMonths: 2044,
            },
        ])("enriches $label", ({ initialMonths, enrichedMonths }) => {
            // Arrange
            const concession = buildMigratedOpenZkConcession({
                initialContractDurationMonths: initialMonths,
                contractDurationMonths: initialMonths,
            });

            // Act
            const result = concession.enrichMigratedBasicData(
                buildEnrichInput({ contractDurationMonths: enrichedMonths }),
                enrichedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.contractDurationMonths).toBe(enrichedMonths);
        });

        it("saves a migrated draft's term above 420 months", () => {
            // Arrange
            const concession = new Concession(
                buildConcessionProps(zk({ isMigrated: true })),
            );

            // Act
            const result = concession.updateConcessionBasicData(
                buildBasicDataInput({ contractDurationMonths: 552 }),
            );

            // Assert
            expectSuccessResult(result);
            expect(concession.contractDurationMonths).toBe(552);
        });
    });

    describe("failure", () => {
        it("holds an amendment of a migrated concession to the one-third limit", () => {
            // Arrange
            const amendment = buildZkAmendment({ isMigrated: true });

            // Act
            const result = amendment.updateConcessionBasicData(
                buildBasicDataInput({
                    contractDurationMonths:
                        maxExtendedContractDurationMonths + 1,
                }),
                {
                    originalContractDurationMonths:
                        initialContractDurationMonths,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                termExtensionExceededKeyword(
                    initialContractDurationMonths,
                    maxExtendedContractDurationMonths,
                ),
            );
        });

        it("refuses a migrated term that does not fit the database column", () => {
            // Arrange
            const concession = buildMigratedOpenZkConcession();

            // Act
            const result = concession.enrichMigratedBasicData(
                buildEnrichInput({ contractDurationMonths: 2_147_483_648 }),
                enrichedAt,
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractDurationMonths"]],
            });
            expect(concession.isAwaitingEnrichment).toBe(true);
        });
    });
});

const workingCopyLaws = [
    [ConcessionLaw.Zpb, ConcessionSubjectType.UndergroundResources],
    [ConcessionLaw.Zv, ConcessionSubjectType.MineralWater],
] as const;

function buildMigratedOpenLotFormConcession(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return buildOpenConcession(
        migrated({
            law: ConcessionLaw.Zpb,
            concessionSubjectType: ConcessionSubjectType.UndergroundResources,
            ...overrides,
        }),
    );
}

describe("Concession.isEnrichedThroughWorkingCopy", () => {
    describe("success", () => {
        it.each(workingCopyLaws)(
            "returns true for a migrated %s concession awaiting enrichment",
            (law, concessionSubjectType) => {
                // Arrange
                const concession = buildMigratedOpenLotFormConcession({
                    law,
                    concessionSubjectType,
                });

                // Act
                const isEnrichedThroughWorkingCopy =
                    concession.isEnrichedThroughWorkingCopy;

                // Assert
                expect(isEnrichedThroughWorkingCopy).toBe(true);
            },
        );

        it("returns false for a migrated ЗУЧК concession awaiting enrichment", () => {
            // Arrange
            const concession = buildOpenConcession(migrated());

            // Act
            const isEnrichedThroughWorkingCopy =
                concession.isEnrichedThroughWorkingCopy;

            // Assert
            expect(isEnrichedThroughWorkingCopy).toBe(false);
        });

        it("returns false for a migrated ЗПБ concession already enriched", () => {
            // Arrange
            const concession = buildMigratedOpenLotFormConcession({
                basicDataEnrichedAt: enrichedAt,
            });

            // Act
            const isEnrichedThroughWorkingCopy =
                concession.isEnrichedThroughWorkingCopy;

            // Assert
            expect(isEnrichedThroughWorkingCopy).toBe(false);
        });
    });
});

describe("Concession.createEnrichmentWorkingCopy", () => {
    describe("success", () => {
        it("copies a migrated ЗПБ concession awaiting enrichment into a draft working copy, leaving the original blocked", () => {
            // Arrange
            const publicationNumber = "2158-371/11.07.2026";
            const original = buildMigratedOpenLotFormConcession({
                publicationNumber,
            });

            // Act
            const result = original.createEnrichmentWorkingCopy();

            // Assert
            expectSuccessResult(result);
            const { amendment } = result.value;
            expect(amendment.id).not.toBe(original.id);
            expect(amendment.amendmentOfConcessionId).toBe(original.id);
            expect(amendment.status).toBe(ConcessionStatus.Draft);
            expect(amendment.law).toBe(ConcessionLaw.Zpb);
            expect(amendment.isMigrated).toBe(true);
            expect(amendment.basicDataEnrichedAt).toBeNull();
            expect(amendment.publicationNumber).toBe(publicationNumber);
            expect(amendment.concessionName).toBe(concessionName);
            expect(original.isAwaitingEnrichment).toBe(true);
        });
    });

    describe("failure", () => {
        it("refuses a migrated ЗУЧК concession, which keeps the reduced enrichment", () => {
            // Arrange
            const concession = buildOpenConcession(migrated());

            // Act
            const result = concession.createEnrichmentWorkingCopy();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.workingCopyNotAvailable,
            );
        });

        it("refuses a migrated ЗПБ concession already enriched", () => {
            // Arrange
            const concession = buildMigratedOpenLotFormConcession({
                basicDataEnrichedAt: enrichedAt,
            });

            // Act
            const result = concession.createEnrichmentWorkingCopy();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.workingCopyNotAvailable,
            );
        });
    });
});

describe("Concession.ensureAmendmentDiscardable", () => {
    describe("success", () => {
        it("allows discarding the amendment of an enriched concession", () => {
            // Arrange
            const original = buildMigratedOpenLotFormConcession({
                basicDataEnrichedAt: enrichedAt,
            });

            // Act
            const result = original.ensureAmendmentDiscardable();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses discarding the working copy of a migrated ЗПБ concession awaiting enrichment", () => {
            // Arrange
            const original = buildMigratedOpenLotFormConcession();

            // Act
            const result = original.ensureAmendmentDiscardable();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.workingCopyNotDiscardable,
            );
        });
    });
});

describe("Concession.applyAmendment of the enrichment working copy", () => {
    describe("success", () => {
        it("merges the working copy and records the enrichment at the apply-back time", () => {
            // Arrange
            const original = buildMigratedOpenLotFormConcession();
            const enrichedName = "Обогатено наименование на находището";
            const enrichedGeoLat = 42.7;
            const enrichedGeoLng = 23.32;
            const copyResult = original.createEnrichmentWorkingCopy();
            expectSuccessResult(copyResult);
            const workingCopy = copyResult.value.amendment;
            expectSuccessResult(
                workingCopy.updateSpecialLawBasicData({
                    concessionName: enrichedName,
                    concedentName: original.concedentName,
                    geoLat: enrichedGeoLat,
                    geoLng: enrichedGeoLng,
                }),
            );

            // Act
            const result = original.applyAmendment(workingCopy, appliedAt);

            // Assert
            expectSuccessResult(result);
            expect(original.concessionName).toBe(enrichedName);
            expect(original.geoLat).toBe(enrichedGeoLat);
            expect(original.geoLng).toBe(enrichedGeoLng);
            expect(original.basicDataEnrichedAt).toEqual(appliedAt);
            expect(original.isAwaitingEnrichment).toBe(false);
            expect(original.status).toBe(ConcessionStatus.Open);
        });

        it("leaves the enrichment time of an already enriched concession unchanged", () => {
            // Arrange
            const original = buildMigratedOpenLotFormConcession({
                basicDataEnrichedAt: enrichedAt,
            });
            const amendmentResult = original.createAmendment();
            expectSuccessResult(amendmentResult);

            // Act
            const result = original.applyAmendment(
                amendmentResult.value.amendment,
                appliedAt,
            );

            // Assert
            expectSuccessResult(result);
            expect(original.basicDataEnrichedAt).toEqual(enrichedAt);
        });
    });
});
