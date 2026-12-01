import { describe, expect, it } from "vitest";
import { formatDateTime } from "@/building-blocks/application/format";
import type { Translator } from "@/building-blocks/application/localization";
import { str } from "@/building-blocks/application/localization";
import {
    basicDataFieldLabels,
    ConcessionSubjectType,
    ConstructionSubType,
    durationCanChangeByOfferLabel,
    type ProcedureBasicData,
    ProcedureStatus,
    ProcedureType,
    procedureTypeLabels,
    ServicesSubType,
} from "../../../procedure";
import { diffProcedureBasicData } from "../../logic/basic-data-diff";

const translate: Translator = (key, values) =>
    values ? `${key} ${JSON.stringify(values)}` : key;

const firstPartnerId = "22222222-2222-7222-8222-222222222222";
const secondPartnerId = "33333333-3333-7333-8333-333333333333";

function buildBasicData(
    overrides: Partial<ProcedureBasicData> = {},
): ProcedureBasicData {
    return {
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        status: ProcedureStatus.Draft,
        concessionName: "Original name",
        concedentName: "Община Бургас",
        isMigrated: false,
        isAwaitingEnrichment: false,
        isAmendment: false,
        isSubjectLocked: false,
        batchId: null,
        publicationNumber: null,
        isAboveEuropeanThreshold: false,
        concessionSubjectType: null,
        constructionSubTypes: [],
        servicesSubTypes: [],
        isSectorActivity: null,
        isReservedConcession: null,
        subjectShortDescription: null,
        cpvMain: null,
        cpvAdditional: [],
        businessActivities: [],
        objectSettlement: null,
        objectMunicipality: null,
        objectNutsCode: null,
        objectShortDescription: null,
        concessionTerritory: null,
        hasAccessories: null,
        accessoriesDescription: null,
        geoLat: null,
        geoLng: null,
        estimatedValueEur: null,
        estimatedValueBgn: null,
        maxDurationMonths: null,
        durationCanChangeByOffer: null,
        procedureType: null,
        submissionDeadline: null,
        awardCriteria: null,
        euFunded: null,
        euProjectInfo: null,
        jointConcedents: [],
        ...overrides,
    };
}

describe("diffProcedureBasicData", () => {
    describe("success", () => {
        it("shows a procedure type that was set by the amendment as its translated label", () => {
            // Arrange
            const original = buildBasicData({ procedureType: null });
            const amendment = buildBasicData({
                procedureType: ProcedureType.Open,
            });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: basicDataFieldLabels.procedureType,
                    oldValue: "",
                    newValue: procedureTypeLabels[ProcedureType.Open],
                },
            ]);
        });

        it("shows a duration that can change by offer as a translated yes or no", () => {
            // Arrange
            const original = buildBasicData({ durationCanChangeByOffer: null });
            const amendment = buildBasicData({
                durationCanChangeByOffer: true,
            });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: basicDataFieldLabels.durationCanChangeByOffer,
                    oldValue: "",
                    newValue: durationCanChangeByOfferLabel(true),
                },
            ]);
        });

        it("shows a submission deadline that was set by the amendment as a formatted date", () => {
            // Arrange
            const original = buildBasicData({ submissionDeadline: null });
            const submissionDeadline = new Date("2026-11-30T12:00:00.000Z");
            const amendment = buildBasicData({ submissionDeadline });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toEqual([
                {
                    label: basicDataFieldLabels.submissionDeadline,
                    oldValue: "",
                    newValue: formatDateTime(submissionDeadline),
                },
            ]);
        });

        it("names an additional CPV code in the requested locale and keeps an unknown code as is", () => {
            // Arrange
            const knownCode = "34928480";
            const knownNameEn = "Waste and rubbish containers and bins";
            const knownNameBg = "Контейнери и кофи за отпадъци и смет";
            const unknownCode = "99999999-9";
            const cpvLabel =
                str.procedures.basicData.subjectSection.cpvAdditional;
            const original = buildBasicData({ cpvAdditional: [] });
            const amendment = buildBasicData({
                cpvAdditional: [knownCode, unknownCode],
            });

            // Act
            const english = diffProcedureBasicData({
                original,
                amendment,
                locale: "en",
                translate,
            });
            const bulgarian = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(english.hasChanges).toBe(true);
            expect(bulgarian.hasChanges).toBe(true);
            expect(english.listDiffs).toEqual([
                {
                    label: cpvLabel,
                    added: [knownNameEn, unknownCode],
                    removed: [],
                },
            ]);
            expect(bulgarian.listDiffs).toEqual([
                {
                    label: cpvLabel,
                    added: [knownNameBg, unknownCode],
                    removed: [],
                },
            ]);
        });

        it("reports a row for a changed field", () => {
            // Arrange
            const original = buildBasicData({ concessionName: "Original" });
            const amendment = buildBasicData({ concessionName: "Amended" });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.procedures.basicData.nameSection.concessionName,
                    oldValue: "Original",
                    newValue: "Amended",
                },
            ]);
        });

        it("reports a was/becomes row for a renamed concedent", () => {
            // Arrange
            const originalName = "Община Бургас";
            const amendedName = "Столична община";
            const original = buildBasicData({ concedentName: originalName });
            const amendment = buildBasicData({ concedentName: amendedName });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.fieldDiffs).toEqual([
                {
                    label: str.procedures.basicData.nameSection.concedentName,
                    oldValue: originalName,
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
            const result = diffProcedureBasicData({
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
                        str.procedures.basicData.nameSection.jointConcedentName,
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
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(false);
            expect(result.fieldDiffs).toEqual([]);
        });

        it("reports no changes for two identical rows", () => {
            // Arrange
            const row = buildBasicData();

            // Act
            const result = diffProcedureBasicData({
                original: row,
                amendment: row,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(false);
            expect(result.fieldDiffs).toEqual([]);
            expect(result.listDiffs).toEqual([]);
        });

        it("diffs the subject type and both subtype lists when the subject type switches from Construction to Services", () => {
            // Arrange
            const original = buildBasicData({
                concessionSubjectType: ConcessionSubjectType.Construction,
                constructionSubTypes: [ConstructionSubType.NewBuild],
                servicesSubTypes: [],
            });
            const amendment = buildBasicData({
                concessionSubjectType: ConcessionSubjectType.Services,
                constructionSubTypes: [],
                servicesSubTypes: [ServicesSubType.Business],
            });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toContainEqual({
                label: str.procedures.basicData.subjectSection.subjectType,
                oldValue: str.procedures.basicData.subjectSection.construction,
                newValue: str.procedures.basicData.subjectSection.services,
            });
            expect(result.listDiffs).toContainEqual({
                label: str.procedures.basicData.subjectSection.servicesSubTypes,
                added: [str.procedures.basicData.servicesSubTypes.business],
                removed: [],
            });
            // The switch away from Construction cleared its subtype list too,
            // and that clearing must be reported rather than silently dropped.
            expect(result.listDiffs).toContainEqual({
                label: str.procedures.basicData.subjectSection
                    .constructionSubTypes,
                added: [],
                removed: [
                    str.procedures.basicData.constructionSubTypes.newBuild,
                ],
            });
        });

        it("surfaces an isSectorActivity change through the translated yes/no labels", () => {
            // Arrange
            const original = buildBasicData({ isSectorActivity: false });
            const amendment = buildBasicData({ isSectorActivity: true });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toContainEqual({
                label: str.procedures.basicData.subjectSection.isSectorActivity,
                oldValue: str.procedures.basicData.no,
                newValue: str.procedures.basicData.yes,
            });
        });

        it("labels a legacy subject type with its migrated-record label", () => {
            // Arrange
            const original = buildBasicData({
                isMigrated: true,
                concessionSubjectType: ConcessionSubjectType.LegacyUseZk2018,
            });
            const amendment = buildBasicData({
                isMigrated: true,
                concessionSubjectType:
                    ConcessionSubjectType.LegacyServicesZk2006,
            });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.fieldDiffs).toContainEqual({
                label: str.procedures.basicData.subjectSection.subjectType,
                oldValue:
                    str.common.migratedRecord.legacySubjectTypes.useZk2018,
                newValue:
                    str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
            });
        });

        it("surfaces award-criteria changes through hasChanges even when no scalar field changed", () => {
            // Arrange
            const original = buildBasicData({
                awardCriteria: [
                    { criterionName: "Price", relativeWeight: 100 },
                ],
            });
            const amendment = buildBasicData({
                awardCriteria: [
                    { criterionName: "Price", relativeWeight: 90 },
                    { criterionName: "Quality", relativeWeight: 10 },
                ],
            });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.fieldDiffs).toEqual([]);
            expect(result.awardCriteria.added).toEqual([
                { criterionName: "Quality", relativeWeight: "10" },
            ]);
            expect(result.awardCriteria.weightChanged).toEqual([
                { criterionName: "Price", oldWeight: "100", newWeight: "90" },
            ]);
        });

        it("surfaces business-activities changes through hasChanges even when no scalar field changed", () => {
            // Arrange
            const original = buildBasicData({
                businessActivities: [{ key: "a", description: "Retail" }],
            });
            const amendment = buildBasicData({
                businessActivities: [
                    { key: "a", description: "Wholesale" },
                    { key: "b", description: "Storage" },
                ],
            });

            // Act
            const result = diffProcedureBasicData({
                original,
                amendment,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.hasChanges).toBe(true);
            expect(result.fieldDiffs).toEqual([]);
            expect(result.businessActivities.added).toEqual([
                { key: "b", description: "Storage" },
            ]);
            expect(result.businessActivities.changed).toEqual([
                {
                    key: "a",
                    oldDescription: "Retail",
                    newDescription: "Wholesale",
                },
            ]);
        });
    });
});
