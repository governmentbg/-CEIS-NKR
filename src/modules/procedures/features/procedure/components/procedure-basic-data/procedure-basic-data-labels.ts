import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ConstructionSubType } from "../../domain/construction-sub-type";
import { ProcedureType } from "../../domain/procedure-type";
import { ServicesSubType } from "../../domain/services-sub-type";

// The basic-data fields the publish validation can flag and the amendment
// comparison can diff, mapped to the labels the form itself uses, so both
// name a field the way the operator saw it on the form. Anything unmapped
// falls back to the raw path.
export const basicDataFieldLabels: Record<string, Keyword> = {
    concessionName: str.procedures.basicData.nameSection.concessionName,
    concedentName: str.procedures.basicData.nameSection.concedentName,
    concessionSubjectType: str.procedures.basicData.subjectSection.subjectType,
    constructionSubTypes:
        str.procedures.basicData.subjectSection.constructionSubTypes,
    servicesSubTypes: str.procedures.basicData.subjectSection.servicesSubTypes,
    isSectorActivity: str.procedures.basicData.subjectSection.isSectorActivity,
    isReservedConcession:
        str.procedures.basicData.subjectSection.isReservedConcession,
    subjectShortDescription:
        str.procedures.basicData.subjectSection.shortDescription,
    cpvMain: str.procedures.basicData.subjectSection.cpvMain,
    cpvAdditional: str.procedures.basicData.subjectSection.cpvAdditional,
    businessActivities:
        str.procedures.basicData.businessActivitiesSection.title,
    businessActivitiesDescription:
        str.procedures.basicData.businessActivitiesSection.description,
    objectSettlement: str.procedures.basicData.objectSection.settlement,
    objectMunicipality: str.procedures.basicData.objectSection.municipality,
    objectNutsCode: str.procedures.basicData.objectSection.nutsCode,
    objectShortDescription:
        str.procedures.basicData.objectSection.shortDescription,
    concessionTerritory:
        str.procedures.basicData.objectSection.concessionTerritory,
    hasAccessories: str.procedures.basicData.objectSection.hasAccessories,
    accessoriesDescription:
        str.procedures.basicData.objectSection.accessoriesDescription,
    geoLat: str.procedures.basicData.objectSection.geoLat,
    geoLng: str.procedures.basicData.objectSection.geoLng,
    estimatedValueEur: str.procedures.basicData.termsSection.estimatedValueEur,
    maxDurationMonths: str.procedures.basicData.termsSection.maxDurationMonths,
    durationCanChangeByOffer:
        str.procedures.basicData.termsSection.durationCanChangeByOffer,
    procedureType: str.procedures.basicData.termsSection.procedureType,
    submissionDeadline:
        str.procedures.basicData.termsSection.submissionDeadline,
    awardCriteria: str.procedures.basicData.criteriaSection.awardCriteria,
    euFunded: str.procedures.basicData.euSection.euFunded,
    euProjectInfo: str.procedures.basicData.euSection.projectInfo,
};

export const procedureTypeLabels: Readonly<Record<ProcedureType, Keyword>> = {
    [ProcedureType.Open]: str.procedures.basicData.procedureTypes.open,
    [ProcedureType.CompetitiveNegotiation]:
        str.procedures.basicData.procedureTypes.competitiveNegotiation,
    [ProcedureType.CompetitiveDialogue]:
        str.procedures.basicData.procedureTypes.competitiveDialogue,
    [ProcedureType.SocialSpecific]:
        str.procedures.basicData.procedureTypes.socialSpecific,
};

export const concessionSubjectTypeLabels: Readonly<
    Record<ConcessionSubjectType, Keyword>
> = {
    [ConcessionSubjectType.Construction]:
        str.procedures.basicData.subjectSection.construction,
    [ConcessionSubjectType.Services]:
        str.procedures.basicData.subjectSection.services,
    [ConcessionSubjectType.LegacyUseZk2018]:
        str.common.migratedRecord.legacySubjectTypes.useZk2018,
    [ConcessionSubjectType.LegacyConstructionZk2006]:
        str.common.migratedRecord.legacySubjectTypes.constructionZk2006,
    [ConcessionSubjectType.LegacyServicesZk2006]:
        str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
        str.common.migratedRecord.legacySubjectTypes
            .specialUseStatePropertyZk1995,
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
        str.common.migratedRecord.legacySubjectTypes
            .specialUseMunicipalPropertyZos,
};

export const constructionSubTypeLabels: Readonly<
    Record<ConstructionSubType, Keyword>
> = {
    [ConstructionSubType.NewBuild]:
        str.procedures.basicData.constructionSubTypes.newBuild,
    [ConstructionSubType.Reconstruction]:
        str.procedures.basicData.constructionSubTypes.reconstruction,
    [ConstructionSubType.Maintenance]:
        str.procedures.basicData.constructionSubTypes.maintenance,
    [ConstructionSubType.Services101]:
        str.procedures.basicData.constructionSubTypes.services101,
    [ConstructionSubType.SocialAnnex3]:
        str.procedures.basicData.constructionSubTypes.socialAnnex3,
    [ConstructionSubType.Business]:
        str.procedures.basicData.constructionSubTypes.business,
};

export const servicesSubTypeLabels: Readonly<Record<ServicesSubType, Keyword>> =
    {
        [ServicesSubType.Construction723]:
            str.procedures.basicData.servicesSubTypes.construction723,
        [ServicesSubType.SocialAnnex3]:
            str.procedures.basicData.servicesSubTypes.socialAnnex3,
        [ServicesSubType.Business]:
            str.procedures.basicData.servicesSubTypes.business,
    };

export function yesNoLabel(value: boolean): Keyword {
    return value ? str.procedures.basicData.yes : str.procedures.basicData.no;
}

export function durationCanChangeByOfferLabel(value: boolean): Keyword {
    return value
        ? str.procedures.basicData.termsSection.durationCanChangeByOfferYes
        : str.procedures.basicData.termsSection.durationCanChangeByOfferNo;
}
