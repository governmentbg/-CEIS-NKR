import { describe, expect, it } from "vitest";
import { formatDate } from "@/building-blocks/application/format";
import type { Translator } from "@/building-blocks/application/localization";
import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { cpvCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import {
    awardedParticipantRankLabels,
    basicDataFieldLabels,
    concessionConstructionSubTypeLabels,
    concessionSubjectTypeLabels,
    concessionYesNoLabel,
} from "../../../concession";
import { AwardedParticipantRank } from "../../../concession/domain/awarded-participant-rank";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import {
    ConcessionConstructionSubType,
    ConcessionServicesSubType,
} from "../../../concession/domain/concession-subject-sub-type";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import type { ConcessionBasicData } from "../../../concession/infrastructure/models/concession-read-models";
import { diffConcessionBasicData } from "../../logic/basic-data-diff";

const translate: Translator = (key, values) =>
    values ? `${key} ${JSON.stringify(values)}` : key;

const firstPartnerId = "22222222-2222-7222-8222-222222222222";
const secondPartnerId = "33333333-3333-7333-8333-333333333333";

const firstCpv = cpvCodes.all[0];
const secondCpv = cpvCodes.all[1];
const firstSettlement = settlements.all[0];

function buildBasicData(
    overrides: Partial<ConcessionBasicData> = {},
): ConcessionBasicData {
    return {
        id: "concession-1",
        concedentOrganizationId: "organization-1",
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Procedure,
        isAmendment: false,
        isMigrated: false,
        isAwaitingEnrichment: false,
        isEnrichedThroughWorkingCopy: false,
        isSubjectChosen: false,
        isSubjectLocked: false,
        isAwardedParticipantRankRequired: false,
        isAboveEuropeanThreshold: false,
        status: ConcessionStatus.Draft,
        procedureId: null,
        concessionName: "Концесия за морски плаж",
        concedentName: "Община Бургас",
        jointConcedents: [],
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: "Описание на предмета",
        objectShortDescription: "Описание на обекта",
        concessionTerritory: "Крайбрежна ивица",
        placesOfPerformance: [],
        geoLat: 42.5,
        geoLng: 23.25,
        awardDecisionNumber: "РД-1",
        awardDecisionDate: new Date("2026-01-15T00:00:00.000Z"),
        awardedParticipantRank: null,
        awardedParticipantRankOtherExplanation: null,
        mainCpvCode: firstCpv.id,
        additionalCpvCodes: [],
        estimatedValueEur: 100_000,
        estimatedValueBgn: null,
        worksVolume: null,
        services: [],
        economicActivities: [],
        investmentProgramAmountEur: null,
        investmentProgramAmountBgn: null,
        minimumConcessionRemunerationEur: null,
        minimumConcessionRemunerationBgn: null,
        concessionPaymentsEur: null,
        concessionPaymentsBgn: null,
        euFundedProject: false,
        euProjectInformation: null,
        concessionaireName: "Концесионер ЕООД",
        concessionaireRegistrationData: "ЕИК 123456789",
        concessionaireNationality: "България",
        concessionaireIsGroup: false,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur: 250_000,
        contractValueBgn: null,
        contractSignedOn: new Date("2026-02-01T00:00:00.000Z"),
        contractStartsOn: new Date("2026-03-01T00:00:00.000Z"),
        contractDurationMonths: 60,
        contractEndsOn: null,
        contractTermLimit: null,
        ...overrides,
    };
}

describe("diffConcessionBasicData", () => {
    describe("success", () => {
        it("reports no changes when the amendment matches the original", () => {
            // Arrange
            const original = buildBasicData();
            const amendment = buildBasicData();

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result).toEqual({
                hasChanges: false,
                fieldDiffs: [],
                listDiffs: [],
            });
        });

        it("reports a changed scalar field with its form label and both values", () => {
            // Arrange
            const editedName = "Концесия за морски плаж – променена";
            const original = buildBasicData();
            const amendment = buildBasicData({ concessionName: editedName });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.concessions.basicData.nameSection.concessionName,
                    oldValue: original.concessionName,
                    newValue: editedName,
                },
            ]);
        });

        it("reports a was/becomes row for a renamed concedent", () => {
            // Arrange
            const amendedName = "Столична община";
            const original = buildBasicData();
            const amendment = buildBasicData({ concedentName: amendedName });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.concessions.basicData.nameSection.concedentName,
                    oldValue: original.concedentName,
                    newValue: amendedName,
                },
            ]);
        });

        it("reports a row only for the renamed joint concedent, numbered by its position", () => {
            // Arrange
            const firstPartnerName = "Община Созопол";
            const secondPartnerName = "Община Несебър";
            const secondPartnerAmendedName = "Община Поморие";
            const original = buildBasicData({
                jointConcedents: [
                    {
                        organizationId: firstPartnerId,
                        concedentName: firstPartnerName,
                    },
                    {
                        organizationId: secondPartnerId,
                        concedentName: secondPartnerName,
                    },
                ],
            });
            const amendment = buildBasicData({
                jointConcedents: [
                    {
                        organizationId: firstPartnerId,
                        concedentName: firstPartnerName,
                    },
                    {
                        organizationId: secondPartnerId,
                        concedentName: secondPartnerAmendedName,
                    },
                ],
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.fieldDiffs).toEqual([
                {
                    label: translate(
                        str.concessions.basicData.nameSection
                            .jointConcedentName,
                        { position: 2 },
                    ),
                    oldValue: secondPartnerName,
                    newValue: secondPartnerAmendedName,
                },
            ]);
        });

        it("reports no concedent rows when neither the concedent nor a joint concedent was renamed", () => {
            // Arrange
            const jointConcedents = [
                {
                    organizationId: firstPartnerId,
                    concedentName: "Община Созопол",
                },
            ];
            const original = buildBasicData({ jointConcedents });
            const amendment = buildBasicData({
                jointConcedents: jointConcedents.map((row) => ({ ...row })),
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result).toEqual({
                hasChanges: false,
                fieldDiffs: [],
                listDiffs: [],
            });
        });

        it("formats dates, numbers and booleans the way the form shows them", () => {
            // Arrange
            const newSignedOn = new Date("2026-04-20T00:00:00.000Z");
            const newDurationMonths = 84;
            const original = buildBasicData();
            const amendment = buildBasicData({
                contractSignedOn: newSignedOn,
                contractDurationMonths: newDurationMonths,
                euFundedProject: true,
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.concessions.basicData.euFundingSection
                        .euFundedProject,
                    oldValue: str.concessions.basicData.no,
                    newValue: str.concessions.basicData.yes,
                },
                {
                    label: str.concessions.basicData.contractSection
                        .contractSignedOn,
                    oldValue: formatDate(original.contractSignedOn),
                    newValue: formatDate(newSignedOn),
                },
                {
                    label: str.concessions.basicData.contractSection
                        .contractDurationMonths,
                    oldValue: String(original.contractDurationMonths),
                    newValue: String(newDurationMonths),
                },
            ]);
        });

        it("reports a coordinate change beyond the third decimal place", () => {
            // Arrange
            const newGeoLat = 42.123999;
            const original = buildBasicData({ geoLat: 42.123456 });
            const amendment = buildBasicData({ geoLat: newGeoLat });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.concessions.basicData.objectSection.geoLat,
                    oldValue: "42,123456",
                    newValue: "42,123999",
                },
            ]);
        });

        it("resolves a CPV code to its localized nomenclature name", () => {
            // Arrange
            const original = buildBasicData();
            const amendment = buildBasicData({ mainCpvCode: secondCpv.id });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "en",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.concessions.basicData.subjectSection.mainCpvCode,
                    oldValue: firstCpv.nameEn,
                    newValue: secondCpv.nameEn,
                },
            ]);
        });

        it("reports an added list value and a removed one on the same row", () => {
            // Arrange
            const original = buildBasicData({
                servicesSubTypes: [ConcessionServicesSubType.Business],
            });
            const amendment = buildBasicData({
                servicesSubTypes: [ConcessionServicesSubType.SocialAnnex3],
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.listDiffs).toEqual([
                {
                    label: str.concessions.basicData.subjectSection
                        .servicesSubTypes,
                    added: [
                        str.concessions.basicData.servicesSubTypes.socialAnnex3,
                    ],
                    removed: [
                        str.concessions.basicData.servicesSubTypes.business,
                    ],
                },
            ]);
        });

        it("renders an added place of performance as its settlement, municipality and NUTS names", () => {
            // Arrange
            const place = {
                settlement: firstSettlement.id,
                municipality: firstSettlement.municipalityId,
                nutsCode: "",
            };
            const original = buildBasicData();
            const amendment = buildBasicData({ placesOfPerformance: [place] });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.listDiffs).toEqual([
                {
                    label: str.concessions.basicData.objectSection.places,
                    added: [expect.stringContaining(firstSettlement.name)],
                    removed: [],
                },
            ]);
        });

        it("reports a dropped duplicate service as one removal", () => {
            // Arrange
            const service = {
                key: "service-1",
                name: "Поддръжка на плажа",
                cpvCode: firstCpv.id,
                priceEur: 1000,
                priceBgn: null,
            };
            const original = buildBasicData({ services: [service, service] });
            const amendment = buildBasicData({ services: [service] });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.listDiffs).toEqual([
                {
                    label: str.concessions.basicData.servicesSection.title,
                    added: [],
                    removed: [expect.stringContaining(service.name)],
                },
            ]);
        });

        it("reports no changes when a duplicated service keeps its occurrence count", () => {
            // Arrange
            const service = {
                key: "service-1",
                name: "Поддръжка на плажа",
                cpvCode: firstCpv.id,
                priceEur: 1000,
                priceBgn: null,
            };
            const original = buildBasicData({ services: [service, service] });
            const amendment = buildBasicData({ services: [service, service] });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(false);
            expect(result.listDiffs).toEqual([]);
        });

        it("shows an unknown CPV code as the raw code", () => {
            // Arrange
            const unknownCpvCode = "not-a-cpv-code";
            const original = buildBasicData();
            const amendment = buildBasicData({ mainCpvCode: unknownCpvCode });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.concessions.basicData.subjectSection.mainCpvCode,
                    oldValue: firstCpv.name,
                    newValue: unknownCpvCode,
                },
            ]);
        });

        it("shows an unset date, subject type and yes/no answer as blank", () => {
            // Arrange
            const signedOn = new Date("2026-02-01T00:00:00.000Z");
            const original = buildBasicData({
                contractSignedOn: null,
                concessionSubjectType: null,
                euFundedProject: null,
            });
            const amendment = buildBasicData({
                contractSignedOn: signedOn,
                concessionSubjectType: ConcessionSubjectType.Services,
                euFundedProject: false,
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: basicDataFieldLabels.concessionSubjectType,
                    oldValue: "",
                    newValue:
                        concessionSubjectTypeLabels[
                            ConcessionSubjectType.Services
                        ],
                },
                {
                    label: basicDataFieldLabels.euFundedProject,
                    oldValue: "",
                    newValue: concessionYesNoLabel(false),
                },
                {
                    label: basicDataFieldLabels.contractSignedOn,
                    oldValue: "",
                    newValue: formatDate(signedOn),
                },
            ]);
        });

        it("shows an awarded participant rank as its label when the amendment sets one", () => {
            // Arrange
            const rank = AwardedParticipantRank.FirstRanked;
            const original = buildBasicData();
            const amendment = buildBasicData({ awardedParticipantRank: rank });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: basicDataFieldLabels.awardedParticipantRank,
                    oldValue: "",
                    newValue: awardedParticipantRankLabels[rank],
                },
            ]);
        });

        it("keeps an unknown construction sub-type as its raw value and labels a known one", () => {
            // Arrange
            const unknownSubType = "legacy_sub_type";
            const original = buildBasicData();
            const amendment = buildBasicData({
                constructionSubTypes: [
                    ConcessionConstructionSubType.NewBuild,
                    unknownSubType,
                ],
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.listDiffs).toEqual([
                {
                    label: basicDataFieldLabels.constructionSubTypes,
                    added: [
                        concessionConstructionSubTypeLabels[
                            ConcessionConstructionSubType.NewBuild
                        ],
                        unknownSubType,
                    ],
                    removed: [],
                },
            ]);
        });

        it("reports an additional CPV code removed and another added by its nomenclature name", () => {
            // Arrange
            const original = buildBasicData({
                additionalCpvCodes: [firstCpv.id],
            });
            const amendment = buildBasicData({
                additionalCpvCodes: [secondCpv.id],
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "en",
                translate,
            });

            // Assert
            expect(result.listDiffs).toEqual([
                {
                    label: basicDataFieldLabels.additionalCpvCodes,
                    added: [secondCpv.nameEn],
                    removed: [firstCpv.nameEn],
                },
            ]);
        });

        it("reports a removed place of performance by its rendered names", () => {
            // Arrange
            const place = {
                settlement: firstSettlement.id,
                municipality: firstSettlement.municipalityId,
                nutsCode: "",
            };
            const original = buildBasicData({ placesOfPerformance: [place] });
            const amendment = buildBasicData();

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.listDiffs).toEqual([
                {
                    label: str.concessions.basicData.objectSection.places,
                    added: [],
                    removed: [expect.stringContaining(firstSettlement.name)],
                },
            ]);
        });

        it("reports an economic activity replaced by another one by its description", () => {
            // Arrange
            const original = buildBasicData({
                economicActivities: [
                    { key: "activity-1", description: "Ferry" },
                ],
            });
            const amendment = buildBasicData({
                economicActivities: [
                    { key: "activity-2", description: "Kiosk" },
                ],
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.listDiffs).toEqual([
                {
                    label: basicDataFieldLabels.economicActivities,
                    added: ["Kiosk"],
                    removed: ["Ferry"],
                },
            ]);
        });

        it("renders a group member with registration data in brackets and one without as its name", () => {
            // Arrange
            const original = buildBasicData({
                concessionaireGroupMembers: null,
            });
            const amendment = buildBasicData({
                concessionaireGroupMembers: [
                    { name: "Member A", registrationData: "EIK 111" },
                    { name: "Member B", registrationData: "" },
                ],
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.listDiffs).toEqual([
                {
                    label: basicDataFieldLabels.concessionaireGroupMembers,
                    added: ["Member A (EIK 111)", "Member B"],
                    removed: [],
                },
            ]);
        });
        // Under a special law the register keeps only the names and the point on
        // the map, so values left over in the hidden columns never surface as
        // a change.
        it.each([ConcessionLaw.Zuchk, ConcessionLaw.Zpb, ConcessionLaw.Zv])(
            "reports only the names and coordinates of a %s concession, never its stale hidden values",
            (law) => {
                // Arrange
                const editedName = "Концесия за морски плаж – променена";
                const editedConcedentName = "Министерство на туризма";
                const editedGeoLat = 42.7;
                const editedGeoLng = 27.9;
                const specialLaw = {
                    law,
                    origin: ConcessionOrigin.SpecialLaw,
                };
                const original = buildBasicData(specialLaw);
                const amendment = buildBasicData({
                    ...specialLaw,
                    concessionName: editedName,
                    concedentName: editedConcedentName,
                    geoLat: editedGeoLat,
                    geoLng: editedGeoLng,
                    contractDurationMonths: 84,
                    concessionaireName: "Друг концесионер ООД",
                    mainCpvCode: secondCpv.id,
                    additionalCpvCodes: [firstCpv.id],
                    placesOfPerformance: [
                        {
                            settlement: firstSettlement.id,
                            municipality: firstSettlement.municipalityId,
                            nutsCode: "",
                        },
                    ],
                    economicActivities: [
                        { key: "activity-1", description: "Търговия" },
                    ],
                });

                // Act
                const result = diffConcessionBasicData({
                    original,
                    amendment,
                    locale: "bg",
                    translate,
                });

                // Assert
                expect(result).toEqual({
                    hasChanges: true,
                    fieldDiffs: [
                        {
                            label: basicDataFieldLabels.concessionName,
                            oldValue: original.concessionName,
                            newValue: editedName,
                        },
                        {
                            label: basicDataFieldLabels.concedentName,
                            oldValue: original.concedentName,
                            newValue: editedConcedentName,
                        },
                        {
                            label: basicDataFieldLabels.geoLat,
                            oldValue: "42,5",
                            newValue: "42,7",
                        },
                        {
                            label: basicDataFieldLabels.geoLng,
                            oldValue: "23,25",
                            newValue: "27,9",
                        },
                    ],
                    listDiffs: [],
                });
            },
        );

        it("reports no change for a special-law amendment that differs only in its hidden values", () => {
            // Arrange
            const specialLaw = {
                law: ConcessionLaw.Zuchk,
                origin: ConcessionOrigin.SpecialLaw,
            };
            const original = buildBasicData(specialLaw);
            const amendment = buildBasicData({
                ...specialLaw,
                contractValueEur: 999_999,
                services: [
                    {
                        key: "service-1",
                        name: "Наем на чадъри",
                        cpvCode: firstCpv.id,
                        priceEur: 10,
                        priceBgn: null,
                    },
                ],
            });

            // Act
            const result = diffConcessionBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result).toEqual({
                hasChanges: false,
                fieldDiffs: [],
                listDiffs: [],
            });
        });
    });
});
