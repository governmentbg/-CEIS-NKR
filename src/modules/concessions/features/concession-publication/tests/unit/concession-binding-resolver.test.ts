import { beforeEach, describe, expect, it, vi } from "vitest";

// The two reads outside the concession are stubbed rather than reached: the
// procedure complement and the concedent identities each come from another
// module's contract.
vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: vi.fn(),
}));
vi.mock("@/modules/procedures/contract", async () => {
    const actual = await vi.importActual<
        typeof import("@/modules/procedures/contract")
    >("@/modules/procedures/contract");

    return {
        ...actual,
        getProcedureAwardNoticeSource: vi.fn(),
    };
});

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import {
    getProcedureAwardNoticeSource,
    ProcedureType,
} from "@/modules/procedures/contract";
import { expectSuccessResult } from "@/tests/default-assertions";
import { AwardedParticipantRank } from "../../../concession/domain/awarded-participant-rank";
import {
    Concession,
    type ConcessionProps,
    type ConcessionUpdateBasicDataInput,
} from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import {
    ConcessionConstructionSubType,
    ConcessionServicesSubType,
} from "../../../concession/domain/concession-subject-sub-type";
import {
    ConcessionSubjectType,
    ProcedureConcessionSubjectType,
} from "../../../concession/domain/concession-subject-type";
import {
    concedentSourceIds,
    createConcessionBindingResolver,
    procedureAwardNoticeSourceIds,
} from "../../application/concession-binding-resolver";
import {
    zuchkBecomesSourceIds,
    zuchkDerivedChangeSourceIds,
    zuchkIdentificationSourceIds,
    zuchkPreviousPublicationSourceIdList,
} from "./zuchk-amendment-notice-source-ids";

const concessionName = "Концесия за морски плаж „Офицерски“";
const subjectShortDescription = "A".repeat(60);
const objectShortDescription = "B".repeat(40);
const concessionaireName = "Морски плаж ЕООД";
const concessionaireRegistrationData = "ЕИК 123456789";
const concessionaireNationality = "BGR";
const concessionTerritory = "C".repeat(30);
const groupMembers = [
    { name: "Морски плаж ЕООД", registrationData: "ЕИК 123456789" },
    { name: "Крайбрежие АД", registrationData: "ЕИК 987654321" },
];
const groupRepresentative = "Иван Петров";
const contractValueEur = 1_200_000;
const contractDurationMonths = 240;
const contractSignedOn = new Date("2026-07-01T09:00:00.000Z");
const contractStartsOn = new Date("2026-08-01T09:00:00.000Z");
const seededSettlement = settlements.all[0];
const seededMunicipality = municipalities.getById(
    seededSettlement.municipalityId,
) as NonNullable<ReturnType<typeof municipalities.getById>>;
const objectNutsCode = nutsCodes.all[0].id;
const placeOfPerformance = {
    settlement: seededSettlement.id,
    municipality: seededSettlement.municipalityId,
    nutsCode: objectNutsCode,
};

// A second site in another district, so the derived district column is provably
// per-row rather than a repeat of the first.
const secondSettlement = settlements.all.find(
    (settlement) =>
        municipalities.getById(settlement.municipalityId)?.districtId !==
        seededMunicipality.districtId,
) as (typeof settlements.all)[number];
const secondMunicipality = municipalities.getById(
    secondSettlement.municipalityId,
) as NonNullable<ReturnType<typeof municipalities.getById>>;
const secondNutsCode = nutsCodes.all[1].id;
const secondPlaceOfPerformance = {
    settlement: secondSettlement.id,
    municipality: secondSettlement.municipalityId,
    nutsCode: secondNutsCode,
};

const services = [
    {
        key: createUuid(),
        name: "Наем на чадъри",
        cpvCode: "92610000",
        priceEur: 12.5,
    },
    {
        key: createUuid(),
        name: "Наем на шезлонги",
        cpvCode: "55900000",
        priceEur: 8,
    },
];
const economicActivities = [
    { key: createUuid(), description: "Търговия с пакетирани стоки" },
    { key: createUuid(), description: "Спортни услуги на морския плаж" },
];

const procedureId = createUuid();
const primaryConcedentOrganizationId = createUuid();
const secondaryConcedentOrganizationId = createUuid();
const tertiaryConcedentOrganizationId = createUuid();

type StubConcedent = NonNullable<
    Awaited<ReturnType<typeof getConcedentOrganizationNameAndType>>
>;

const primaryConcedent: StubConcedent = {
    organizationName: "Община Варна",
    concedentName: "Кмет на община Варна",
    concedentType: "municipal",
};
const secondaryConcedent: StubConcedent = {
    organizationName: "Министерство на туризма",
    concedentName: "Министър на туризма",
    concedentType: "state",
};
const tertiaryConcedent: StubConcedent = {
    organizationName: "Община Бургас",
    concedentName: "Кмет на община Бургас",
    concedentType: "municipal",
};
const concedentsByOrganizationId: Record<string, StubConcedent> = {
    [primaryConcedentOrganizationId]: primaryConcedent,
    [secondaryConcedentOrganizationId]: secondaryConcedent,
    [tertiaryConcedentOrganizationId]: tertiaryConcedent,
};

const awardNoticeSource: NonNullable<
    Awaited<ReturnType<typeof getProcedureAwardNoticeSource>>
> = {
    procedureType: ProcedureType.Open,
    awardCriteria: [
        {
            criterionName: "Най-високо концесионно възнаграждение",
            relativeWeight: 60,
        },
        { criterionName: "Инвестиционна програма", relativeWeight: 40 },
    ],
    previousNoticeIdentifier: "0f1d5a2c-8f4f-4f0e-9a1b-2c3d4e5f6a7b",
    previousNoticePublicationNumber: "123456-2026",
    openingNoticeRegime: null,
};

const getConcedentMock = vi.mocked(getConcedentOrganizationNameAndType);
const getAwardNoticeSourceMock = vi.mocked(getProcedureAwardNoticeSource);

// The names the concession itself states, deliberately unlike the profiles'
// current names, so a test can tell which one a source answered from.
const snapshotConcedentName = "Кмет на община Варна към сключването";

function snapshotJointConcedentName(index: number): string {
    return `Съвместен концедент ${index + 1} към сключването`;
}

function buildZkConcession(
    jointConcedentOrganizationIds: readonly string[] = [],
    subject: {
        concessionSubjectType: ProcedureConcessionSubjectType;
        constructionSubTypes: string[];
        servicesSubTypes: string[];
    } = {
        concessionSubjectType: ProcedureConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [ConcessionServicesSubType.Business],
    },
): Concession {
    const createResult = Concession.createFromProcedure({
        concedentOrganizationId: primaryConcedentOrganizationId,
        procedureId,
        procedurePublicationNumber: "1211-7/01.02.2026",
        concessionName,
        isAboveEuropeanThreshold: true,
        concessionSubjectType: subject.concessionSubjectType,
        constructionSubTypes: subject.constructionSubTypes,
        servicesSubTypes: subject.servicesSubTypes,
        subjectShortDescription,
        objectShortDescription,
        concessionTerritory,
        placesOfPerformance: [placeOfPerformance],
        businessActivities: [],
        geoLat: 43.2,
        geoLng: 27.9,
        awardDecisionNumber: "РД-16-8",
        awardDecisionDate: new Date("2026-02-11T00:00:00.000Z"),
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        mainCpvCode: "92000000",
        additionalCpvCodes: ["92610000", "55900000"],
        estimatedValueEur: 1_500_000,
        services: [],
        euFundedProject: null,
        euProjectInformation: null,
        concessionaireName,
        concessionaireRegistrationData,
        concessionaireNationality,
        concessionaireIsGroup: true,
        concessionaireGroupMembers: groupMembers,
        concessionaireGroupRepresentative: groupRepresentative,
        contractValueEur,
        contractDurationMonths,
        concedentName: snapshotConcedentName,
        jointConcedents: jointConcedentOrganizationIds.map(
            (organizationId, index) => ({
                organizationId,
                concedentName: snapshotJointConcedentName(index),
            }),
        ),
    });
    expectSuccessResult(createResult);

    const concession = createResult.value.concession;
    expectSuccessResult(
        concession.updateConcessionBasicData(
            buildBasicDataInput(true, {
                jointConcedentNames: concession.jointConcedents,
            }),
        ),
    );

    return concession;
}

// The whole request the basic-data form sends, read off the concession with the
// contract term filled in. One shape for every law: nothing on this form is
// reserved to the procedure any more
// (docs/adr/0013-concession-amendment-publication-forms.md).
function buildBasicDataInput(
    concessionaireIsGroup: boolean,
    overrides: Partial<ConcessionUpdateBasicDataInput> = {},
): ConcessionUpdateBasicDataInput {
    return {
        contractValueEur,
        contractSignedOn,
        contractStartsOn,
        contractDurationMonths,
        concessionName,
        concedentName: snapshotConcedentName,
        jointConcedentNames: [],
        subjectShortDescription,
        objectShortDescription,
        concessionTerritory,
        placesOfPerformance: [placeOfPerformance],
        geoLat: 43.2,
        geoLng: 27.9,
        awardDecisionNumber: "РД-16-8",
        awardDecisionDate: new Date("2026-02-11T00:00:00.000Z"),
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        awardedParticipantRankOtherExplanation: null,
        mainCpvCode: "92000000",
        additionalCpvCodes: ["92610000", "55900000"],
        estimatedValueEur: 1_500_000,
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
        concessionaireIsGroup,
        concessionaireGroupMembers: concessionaireIsGroup ? groupMembers : null,
        concessionaireGroupRepresentative: concessionaireIsGroup
            ? groupRepresentative
            : null,
        ...overrides,
    };
}

function buildSpecialLawConcession(
    law: SpecialConcessionLaw = ConcessionLaw.Zuchk,
): Concession {
    const createResult = Concession.create({
        concedentOrganizationId: primaryConcedentOrganizationId,
        law,
        concessionName,
        concedentName: snapshotConcedentName,
        concedentType: ConcedentType.State,
    });
    expectSuccessResult(createResult);

    return createResult.value.concession;
}

// Only a ЗК concession keeps the full basic data; a special-law one holds
// just its name and coordinates
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
function buildFilledZkConcession(
    overrides: Partial<ConcessionUpdateBasicDataInput> = {},
): Concession {
    const concession = buildZkConcession();
    expectSuccessResult(
        concession.updateConcessionBasicData(
            buildBasicDataInput(false, overrides),
        ),
    );

    return concession;
}

// Only the migration sets `isMigrated`, so a migrated concession is
// reconstituted from its stored props rather than created.
function buildMigratedConcession(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession({
        id: createUuid(),
        concedentOrganizationId: primaryConcedentOrganizationId,
        law: ConcessionLaw.Zuchk,
        origin: ConcessionOrigin.SpecialLaw,
        status: ConcessionStatus.Open,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName,
        isAboveEuropeanThreshold: null,
        isMigrated: true,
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
    });
}

beforeEach(() => {
    getConcedentMock.mockReset();
    getConcedentMock.mockImplementation(
        async (organizationId: string) =>
            concedentsByOrganizationId[organizationId] ?? null,
    );
    getAwardNoticeSourceMock.mockReset();
    getAwardNoticeSourceMock.mockResolvedValue(awardNoticeSource);
});

describe("createConcessionBindingResolver", () => {
    describe("success", () => {
        it("maps the register's own fields to their concession source ids", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concessionName",
                "concession.subjectShortDescription",
                "concession.lotDescription",
                "concession.contractNature",
                "concession.concessionaireName",
                "concession.concessionaireRegistrationData",
                "concession.contractValueEur",
                "concession.contractSignedOn",
                "concession.contractStartsOn",
                "concession.contractDurationMonths",
                "concession.objectNutsCode",
                "concession.objectSettlementName",
                "concession.procedurePublicationNumber",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.concessionName": concessionName,
                "concession.subjectShortDescription": subjectShortDescription,
                "concession.lotDescription": `${subjectShortDescription}\n\n${objectShortDescription}`,
                "concession.contractNature": "services",
                "concession.concessionaireName": concessionaireName,
                "concession.concessionaireRegistrationData":
                    concessionaireRegistrationData,
                "concession.contractValueEur": "1200000",
                "concession.contractSignedOn": "2026-07-01",
                "concession.contractStartsOn": "2026-08-01",
                "concession.contractDurationMonths": "240",
                "concession.objectNutsCode": objectNutsCode,
                "concession.objectSettlementName": seededSettlement.name,
                "concession.procedurePublicationNumber": "1211-7/01.02.2026",
            });
        });

        it("names the object's settlement and municipality rather than their nomenclature ids", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.objectSettlementName",
                "concession.objectMunicipalityName",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.objectSettlementName": seededSettlement.name,
                "concession.objectMunicipalityName": seededMunicipality.name,
            });
        });

        it("answers every site's NUTS code and settlement name index-aligned", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildFilledZkConcession({
                    placesOfPerformance: [
                        placeOfPerformance,
                        secondPlaceOfPerformance,
                    ],
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.placeNutsCodes",
                "concession.placeSettlementNames",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.placeNutsCodes": [objectNutsCode, secondNutsCode],
                "concession.placeSettlementNames": [
                    seededSettlement.name,
                    secondSettlement.name,
                ],
            });
        });

        it("leaves a place's names empty when its nomenclature ids are unknown", async () => {
            // Arrange
            const unknownPlace = {
                settlement: createUuid(),
                municipality: createUuid(),
                nutsCode: objectNutsCode,
            };
            const resolver = createConcessionBindingResolver(
                buildMigratedConcession({
                    placesOfPerformance: [unknownPlace],
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.placeSettlementNames",
                "concession.placeMunicipalityNames",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.placeSettlementNames": [""],
                "concession.placeMunicipalityNames": [""],
            });
        });

        // The TED award notice's place NUTS field takes the nuts-lvl3 codelist
        // alone while the register accepts any level, so a coarser code answers
        // blank for its row and the notice leaves that row to the author.
        it("answers each site's NUTS code for the TED notice only when it is level 3", async () => {
            // Arrange
            const coarseNutsCode = nutsCodes.all.find(
                (nutsCode) => !nutsCodes.isLevel3(nutsCode.id),
            )?.id as string;
            const level3NutsCode = nutsCodes.all.find((nutsCode) =>
                nutsCodes.isLevel3(nutsCode.id),
            )?.id as string;
            const resolver = createConcessionBindingResolver(
                buildFilledZkConcession({
                    placesOfPerformance: [
                        { ...placeOfPerformance, nutsCode: coarseNutsCode },
                        {
                            ...secondPlaceOfPerformance,
                            nutsCode: level3NutsCode,
                        },
                    ],
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.placeNutsCodes",
                "concession.placeNutsLvl3Codes",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.placeNutsCodes": [coarseNutsCode, level3NutsCode],
                "concession.placeNutsLvl3Codes": ["", level3NutsCode],
            });
        });

        it("answers every site's municipality as its nomenclature label for the Приложение № 4 location group", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildFilledZkConcession({
                    placesOfPerformance: [
                        placeOfPerformance,
                        secondPlaceOfPerformance,
                    ],
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.placeMunicipalityNames",
            ]);

            // Assert — the Формуляр's read-only location columns are plain
            // text, so they bind names rather than ids.
            expect(resolved).toEqual({
                "concession.placeMunicipalityNames": [
                    seededMunicipality.name,
                    secondMunicipality.name,
                ],
            });
        });

        it("answers the services table as index-aligned columns and both keyed collections as one row per line", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildFilledZkConcession({
                    services,
                    economicActivities,
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.serviceNames",
                "concession.servicePrices",
                "concession.economicActivitiesDescription",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.serviceNames": [services[0].name, services[1].name],
                "concession.servicePrices": ["12.5", "8"],
                "concession.economicActivitiesDescription": `${economicActivities[0].description}\n${economicActivities[1].description}`,
            });
        });

        it("answers both keyed collections as empty when the register holds no rows", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildFilledZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.serviceNames",
                "concession.servicePrices",
                "concession.economicActivitiesDescription",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.serviceNames": [],
                "concession.servicePrices": [],
                "concession.economicActivitiesDescription": "",
            });
        });

        it("answers the amounts and the EU-funding pair the award notices now bind", async () => {
            // Arrange
            const investmentProgramAmountEur = 750_000;
            const minimumConcessionRemunerationEur = 42_500.5;
            const euProjectInformation = "ОП „Развитие на регионите“ 2021-2027";
            const resolver = createConcessionBindingResolver(
                buildFilledZkConcession({
                    investmentProgramAmountEur,
                    minimumConcessionRemunerationEur,
                    euFundedProject: true,
                    euProjectInformation,
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.estimatedValueEur",
                "concession.investmentProgramAmountEur",
                "concession.minimumConcessionRemunerationEur",
                "concession.euFundedProjectCode",
                "concession.euFundedCode",
                "concession.euProjectInformation",
                "concession.awardDecisionNumber",
                "concession.awardDecisionDate",
            ]);

            // Assert — the EU-funding answer in both notices' vocabularies: the
            // Bulgarian yes/no and TED's eu-funded codelist.
            expect(resolved).toEqual({
                "concession.estimatedValueEur": "1500000",
                "concession.investmentProgramAmountEur": "750000",
                "concession.minimumConcessionRemunerationEur": "42500.5",
                "concession.euFundedProjectCode": "yes",
                "concession.euFundedCode": "eu-funds",
                "concession.euProjectInformation": euProjectInformation,
                "concession.awardDecisionNumber": "РД-16-8",
                "concession.awardDecisionDate": "2026-02-11",
            });
        });

        it("answers the EU-funding codes as unanswered when the register was never told", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildSpecialLawConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.euFundedProjectCode",
                "concession.euFundedCode",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.euFundedProjectCode": "",
                "concession.euFundedCode": "",
            });
        });

        it("answers the concessionaire block, its group and the concession territory", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concessionaireNationality",
                "concession.concessionaireIsGroupCode",
                "concession.concessionaireGroupMemberNames",
                "concession.concessionaireGroupMemberRegistrationData",
                "concession.concessionaireGroupRepresentative",
                "concession.concessionTerritory",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.concessionaireNationality":
                    concessionaireNationality,
                "concession.concessionaireIsGroupCode": "yes",
                "concession.concessionaireGroupMemberNames": groupMembers.map(
                    (member) => member.name,
                ),
                "concession.concessionaireGroupMemberRegistrationData":
                    groupMembers.map((member) => member.registrationData),
                "concession.concessionaireGroupRepresentative":
                    groupRepresentative,
                "concession.concessionTerritory": concessionTerritory,
            });
        });

        it("answers each subject sub-type as checked or explicitly unchecked", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession([], {
                    concessionSubjectType:
                        ProcedureConcessionSubjectType.Construction,
                    constructionSubTypes: [
                        ConcessionConstructionSubType.NewBuild,
                        ConcessionConstructionSubType.SocialAnnex3,
                    ],
                    servicesSubTypes: [],
                }),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concessionSubjectTypeCode",
                "concession.constructionSubTypeNewBuild",
                "concession.constructionSubTypeSocialAnnex3",
                "concession.constructionSubTypeBusiness",
                "concession.servicesSubTypeBusiness",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.concessionSubjectTypeCode": "construction",
                "concession.constructionSubTypeNewBuild": "true",
                "concession.constructionSubTypeSocialAnnex3": "true",
                "concession.constructionSubTypeBusiness": "false",
                "concession.servicesSubTypeBusiness": "false",
            });
        });

        it("answers the special-law notice's own sources from the concession alone", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildSpecialLawConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concessionSubjectTypeName",
                "concession.zuchkProcedureTypeName",
                "concession.geoLat",
                "concession.geoLng",
            ]);

            // Assert — a ЗУЧК concession's subject is SEA_BEACH by derivation,
            // and a freshly created one carries no coordinates yet.
            expect(resolved).toEqual({
                "concession.concessionSubjectTypeName":
                    "услуги по управление, експлоатация и поддържане на морски плаж (със CPV код 92332000-7 „Услуги по експлоатация на плажове“)",
                "concession.zuchkProcedureTypeName": "Открита процедура",
                "concession.geoLat": "",
                "concession.geoLng": "",
            });
        });

        it("answers the migrated flag as yes for a migrated concession and no for any other", async () => {
            // Arrange
            const migrated = createConcessionBindingResolver(
                buildMigratedConcession(),
            );
            const registered = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const [migratedResolved, registeredResolved] = await Promise.all([
                migrated.resolve(["concession.isMigratedCode"]),
                registered.resolve(["concession.isMigratedCode"]),
            ]);

            // Assert
            expect(migratedResolved).toEqual({
                "concession.isMigratedCode": "yes",
            });
            expect(registeredResolved).toEqual({
                "concession.isMigratedCode": "no",
            });
        });

        it.each([
            { law: ConcessionLaw.Zk, build: () => buildZkConcession() },
            {
                law: ConcessionLaw.Zpb,
                build: () => buildSpecialLawConcession(ConcessionLaw.Zpb),
            },
            {
                law: ConcessionLaw.Zv,
                build: () => buildSpecialLawConcession(ConcessionLaw.Zv),
            },
        ])(
            "exposes neither an unbound nor a blank-tolerant source for a $law concession",
            ({ build }) => {
                // Act
                const resolver = createConcessionBindingResolver(build());

                // Assert
                expect(resolver.unboundSourceIds).toBeUndefined();
                expect(resolver.blankTolerantSourceIds).toBeUndefined();
            },
        );

        // Its published amendment notices keep the answers they were published
        // with, and nothing reads the hidden columns into them.
        it("unbinds both what becomes and the previous-publication sources for a ЗУЧК concession that is not an amendment copy", () => {
            // Act
            const resolver = createConcessionBindingResolver(
                buildSpecialLawConcession(),
            );

            // Assert
            expect(resolver.blankTolerantSourceIds).toBeUndefined();
            expect([...(resolver.unboundSourceIds ?? [])].sort()).toEqual(
                [
                    ...zuchkIdentificationSourceIds,
                    ...zuchkBecomesSourceIds,
                    "concession.objectNutsCode",
                    ...zuchkDerivedChangeSourceIds,
                    ...zuchkPreviousPublicationSourceIdList,
                ].sort(),
            );
        });

        it.each([
            {
                concessionSubjectType:
                    ConcessionSubjectType.LegacyConstructionZk2006,
                expectedKind: "legacyConstructionZk2006",
            },
            {
                concessionSubjectType:
                    ConcessionSubjectType.LegacyServicesZk2006,
                expectedKind: "legacyServicesZk2006",
            },
            {
                concessionSubjectType: ConcessionSubjectType.LegacyUseZk2018,
                expectedKind: "legacyUseZk2018",
            },
            {
                concessionSubjectType:
                    ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995,
                expectedKind: "legacySpecialUseStatePropertyZk1995",
            },
            {
                concessionSubjectType:
                    ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos,
                expectedKind: "legacySpecialUseMunicipalPropertyZos",
            },
        ])(
            "answers the kind and the type of the legacy subject $concessionSubjectType as its own option",
            async ({ concessionSubjectType, expectedKind }) => {
                // Arrange
                const resolver = createConcessionBindingResolver(
                    buildMigratedConcession({
                        law: ConcessionLaw.Zk,
                        origin: ConcessionOrigin.Annex4Exception,
                        isAboveEuropeanThreshold: false,
                        concessionSubjectType,
                    }),
                );

                // Act
                const resolved = await resolver.resolve([
                    "concession.concessionSubjectKindCode",
                    "concession.concessionSubjectTypeCode",
                ]);

                // Assert
                expect(resolved).toEqual({
                    "concession.concessionSubjectKindCode": expectedKind,
                    "concession.concessionSubjectTypeCode": expectedKind,
                });
            },
        );

        it("reads the concession object's coordinates as plain numbers", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.geoLat",
                "concession.geoLng",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.geoLat": "43.2",
                "concession.geoLng": "27.9",
            });
        });

        it("answers every procedure source id for a ЗК concession", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                ...procedureAwardNoticeSourceIds,
            ]);

            // Assert
            expect(Object.keys(resolved).sort()).toEqual(
                [...procedureAwardNoticeSourceIds].sort(),
            );
            expect(resolved).toEqual({
                "procedure.procedureTypeCode": "open",
                "procedure.procedureTypeName": "Открита процедура",
                "procedure.awardCriteriaNames": [
                    "Най-високо концесионно възнаграждение",
                    "Инвестиционна програма",
                ],
                "procedure.awardCriteriaWeights": ["60", "40"],
                "procedure.previousNoticeIdentifier":
                    "0f1d5a2c-8f4f-4f0e-9a1b-2c3d4e5f6a7b",
                "procedure.previousNoticePublicationNumber": "123456-2026",
            });
            expect(getAwardNoticeSourceMock).toHaveBeenCalledWith(procedureId);
        });

        // TED's own codelist has no entry for the light regime, so
        // `procedure.procedureTypeCode` is empty for it. A national notice must
        // still print the procedure it announces, which is why the Bulgarian
        // form binds the name rather than the code.
        it("names the light regime, which TED's codelist leaves empty", async () => {
            // Arrange
            getAwardNoticeSourceMock.mockResolvedValue({
                ...awardNoticeSource,
                procedureType: ProcedureType.SocialSpecific,
            });
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.procedureTypeCode",
                "procedure.procedureTypeName",
            ]);

            // Assert
            expect(resolved["procedure.procedureTypeCode"]).toBe("");
            expect(resolved["procedure.procedureTypeName"]).toBe(
                "Процедура по чл. 52, ал. 3 от Закона за концесиите – само за концесия за социални и други специфични услуги",
            );
        });

        it("names the sole concedent by its office", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([...concedentSourceIds]);

            // Assert
            expect(resolved).toEqual({
                "concedent.grantorTypeCode": "mayor",
                "concedent.jointAuthorityTypes": [],
                "concedent.zvGrantorCode": "municipalCouncil",
                "concession.zvContractSigningAuthorityTitle":
                    snapshotConcedentName,
                "concedent.zvOwnershipTypeCode": "publicMunicipalProperty",
            });
        });

        // The ЗВ Формуляр's grantor block: a ministry concedent answers the
        // Council of Ministers, the statutory organ title and exclusive state
        // property, all derived from the one concedent fact so the three
        // answers agree by construction.
        it("derives the ЗВ grantor block of a state concedent from its type", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(secondaryConcedent);
            const resolver = createConcessionBindingResolver(
                buildSpecialLawConcession(ConcessionLaw.Zv),
            );
            // Act
            const resolved = await resolver.resolve([
                "concedent.zvGrantorCode",
                "concession.zvContractSigningAuthorityTitle",
                "concedent.zvOwnershipTypeCode",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concedent.zvGrantorCode": "councilOfMinisters",
                "concession.zvContractSigningAuthorityTitle":
                    "Министърът на околната среда и водите",
                "concedent.zvOwnershipTypeCode": "exclusiveStateProperty",
            });
        });

        it("answers the ЗВ grantor block empty when the concedent cannot be resolved", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);
            const resolver = createConcessionBindingResolver(
                buildSpecialLawConcession(ConcessionLaw.Zv),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concedentName",
                "concedent.grantorTypeCode",
                "concedent.zvGrantorCode",
                "concession.zvContractSigningAuthorityTitle",
                "concedent.zvOwnershipTypeCode",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.concedentName": snapshotConcedentName,
                "concedent.grantorTypeCode": "",
                "concedent.zvGrantorCode": "",
                "concession.zvContractSigningAuthorityTitle": "",
                "concedent.zvOwnershipTypeCode": "",
            });
        });

        it("answers the concedent name from the concession without reading the profile", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concedentName",
                "concession.jointAuthorityNames",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.concedentName": snapshotConcedentName,
                "concession.jointAuthorityNames": [],
            });
            expect(getConcedentMock).not.toHaveBeenCalled();
        });

        it("names every authority of a joint concession as the concession states them, primary first", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession([
                    secondaryConcedentOrganizationId,
                    tertiaryConcedentOrganizationId,
                ]),
            );

            // Act
            const resolved = await resolver.resolve([
                ...concedentSourceIds,
                "concession.concedentName",
                "concession.jointAuthorityNames",
            ]);

            // Assert — the ЗВ ids still answer from the primary concedent: a
            // special-law concession cannot be joint, so the pairing never
            // occurs for the one form that declares them.
            expect(resolved).toEqual({
                "concedent.grantorTypeCode": "jointConcessionAuthority",
                "concession.concedentName": snapshotConcedentName,
                "concession.jointAuthorityNames": [
                    snapshotConcedentName,
                    snapshotJointConcedentName(0),
                    snapshotJointConcedentName(1),
                ],
                "concedent.jointAuthorityTypes": [
                    "Кмет на община",
                    "Министър",
                    "Кмет на община",
                ],
                "concedent.zvGrantorCode": "municipalCouncil",
                "concession.zvContractSigningAuthorityTitle":
                    snapshotConcedentName,
                "concedent.zvOwnershipTypeCode": "publicMunicipalProperty",
            });
        });

        it("reads the procedure only when a form declares one of its source ids", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            await resolver.resolve(["concession.concessionName"]);

            // Assert
            expect(getAwardNoticeSourceMock).not.toHaveBeenCalled();
            expect(getConcedentMock).not.toHaveBeenCalled();
        });

        it("omits the whole procedure set for a special-law concession", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildSpecialLawConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                ...procedureAwardNoticeSourceIds,
            ]);

            // Assert
            expect(getAwardNoticeSourceMock).not.toHaveBeenCalled();
            expect(resolved["procedure.procedureTypeCode"]).toBe("");
            expect(resolved["procedure.procedureTypeName"]).toBe("");
            expect(resolved["procedure.awardCriteriaNames"]).toEqual([]);
            expect(resolved["procedure.previousNoticePublicationNumber"]).toBe(
                "",
            );
        });

        it("omits a source id no producer answers", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concessionName",
                "concession.unknownField",
            ]);

            // Assert
            expect(Object.keys(resolved)).toEqual([
                "concession.concessionName",
            ]);
        });

        it("leaves the procedure set empty when the procedure no longer resolves", async () => {
            // Arrange
            getAwardNoticeSourceMock.mockResolvedValue(null);
            const resolver = createConcessionBindingResolver(
                buildZkConcession(),
            );

            // Act
            const resolved = await resolver.resolve([
                "procedure.procedureTypeName",
                "procedure.previousNoticeIdentifier",
            ]);

            // Assert
            expect(resolved).toEqual({
                "procedure.procedureTypeName": "",
                "procedure.previousNoticeIdentifier": "",
            });
        });
    });
});

function buildAnnex4Concession(isAboveEuropeanThreshold: boolean): Concession {
    const createResult = Concession.createAnnex4Exception({
        concedentOrganizationId: primaryConcedentOrganizationId,
        concessionName,
        concedentName: "Кмет на община Тестово",
        isAboveEuropeanThreshold,
    });
    expectSuccessResult(createResult);

    return createResult.value.concession;
}

describe("createConcessionBindingResolver for a concession under Приложение № 4", () => {
    describe("success", () => {
        it.each([
            {
                isAboveEuropeanThreshold: true,
                euThresholdCode: "aboveEuThreshold",
                tedAwardNoticeRequiredCode: "yes",
            },
            {
                isAboveEuropeanThreshold: false,
                euThresholdCode: "belowEuThreshold",
                tedAwardNoticeRequiredCode: "no",
            },
        ])(
            "answers the threshold and the TED question from the threshold $isAboveEuropeanThreshold alone",
            async ({
                isAboveEuropeanThreshold,
                euThresholdCode,
                tedAwardNoticeRequiredCode,
            }) => {
                // Arrange
                const resolver = createConcessionBindingResolver(
                    buildAnnex4Concession(isAboveEuropeanThreshold),
                );

                // Act
                const resolved = await resolver.resolve([
                    "concession.euThresholdCode",
                    "concession.tedAwardNoticeRequiredCode",
                ]);

                // Assert
                expect(resolved).toEqual({
                    "concession.euThresholdCode": euThresholdCode,
                    "concession.tedAwardNoticeRequiredCode":
                        tedAwardNoticeRequiredCode,
                });
            },
        );

        it("answers the procedure set as a direct award without asking any procedure", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildAnnex4Concession(true),
            );

            // Act
            const resolved = await resolver.resolve([
                ...procedureAwardNoticeSourceIds,
            ]);

            // Assert
            expect(resolved).toEqual({
                "procedure.procedureTypeCode": "neg-wo-call",
                "procedure.procedureTypeName":
                    "Договаряне без предварително обявление",
                "procedure.awardCriteriaNames": [],
                "procedure.awardCriteriaWeights": [],
                "procedure.previousNoticeIdentifier": "",
                "procedure.previousNoticePublicationNumber": "",
            });
            expect(getAwardNoticeSourceMock).not.toHaveBeenCalled();
        });

        it("answers the subject empty while the draft has none", async () => {
            // Arrange
            const resolver = createConcessionBindingResolver(
                buildAnnex4Concession(false),
            );

            // Act
            const resolved = await resolver.resolve([
                "concession.concessionSubjectTypeCode",
                "concession.contractNature",
            ]);

            // Assert
            expect(resolved).toEqual({
                "concession.concessionSubjectTypeCode": "",
                "concession.contractNature": "",
            });
        });

        it("derives the end date from the start and the term, and answers it empty while either is missing", async () => {
            // Arrange
            const withTerm = buildAnnex4Concession(false);
            expectSuccessResult(
                withTerm.updateConcessionBasicData(
                    buildBasicDataInput(false, {
                        contractStartsOn: new Date("2026-04-01T00:00:00.000Z"),
                        contractDurationMonths: 12,
                    }),
                ),
            );
            const withoutStart = buildAnnex4Concession(false);
            expectSuccessResult(
                withoutStart.updateConcessionBasicData(
                    buildBasicDataInput(false, { contractStartsOn: null }),
                ),
            );

            // Act
            const derived = await createConcessionBindingResolver(
                withTerm,
            ).resolve(["concession.contractEndsOn"]);
            const missing = await createConcessionBindingResolver(
                withoutStart,
            ).resolve(["concession.contractEndsOn"]);

            // Assert
            expect(derived).toEqual({
                "concession.contractEndsOn": "2027-04-01",
            });
            expect(missing).toEqual({ "concession.contractEndsOn": "" });
        });
    });
});
