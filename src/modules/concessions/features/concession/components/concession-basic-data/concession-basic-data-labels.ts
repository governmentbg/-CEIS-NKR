import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import { AwardedParticipantRank } from "../../domain/awarded-participant-rank";
import {
    ConcessionConstructionSubType,
    ConcessionServicesSubType,
} from "../../domain/concession-subject-sub-type";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";

// The basic-data fields the publish validation can flag and the amendment
// comparison can diff, mapped to the labels the form itself uses, so both name a
// field the way the operator saw it on the form. Anything unmapped falls back to
// the raw path.
export const basicDataFieldLabels: Record<string, Keyword> = {
    concessionName: str.concessions.basicData.nameSection.concessionName,
    concedentName: str.concessions.basicData.nameSection.concedentName,
    concessionSubjectType: str.concessions.basicData.subjectSection.subjectType,
    subjectShortDescription:
        str.concessions.basicData.subjectSection.shortDescription,
    constructionSubTypes:
        str.concessions.basicData.subjectSection.constructionSubTypes,
    servicesSubTypes: str.concessions.basicData.subjectSection.servicesSubTypes,
    placesOfPerformance: str.concessions.basicData.objectSection.places,
    settlement: str.concessions.basicData.objectSection.settlement,
    municipality: str.concessions.basicData.objectSection.municipality,
    nutsCode: str.concessions.basicData.objectSection.nutsCode,
    mainCpvCode: str.concessions.basicData.subjectSection.mainCpvCode,
    additionalCpvCodes:
        str.concessions.basicData.subjectSection.additionalCpvCodes,
    worksVolume: str.concessions.basicData.subjectSection.worksVolume,
    awardDecisionNumber: str.concessions.basicData.awardDecisionSection.number,
    awardDecisionDate: str.concessions.basicData.awardDecisionSection.date,
    awardedParticipantRank:
        str.concessions.basicData.awardDecisionSection.awardedParticipantRank,
    awardedParticipantRankOtherExplanation:
        str.concessions.basicData.awardDecisionSection
            .awardedParticipantRankOtherExplanation,
    services: str.concessions.basicData.servicesSection.title,
    economicActivities:
        str.concessions.basicData.economicActivitiesSection.title,
    description:
        str.concessions.basicData.economicActivitiesSection.description,
    cpvCode: str.concessions.basicData.servicesSection.cpvCode,
    priceEur: str.concessions.basicData.servicesSection.priceEur,
    estimatedValueEur:
        str.concessions.basicData.contractSection.estimatedValueEur,
    investmentProgramAmountEur:
        str.concessions.basicData.contractSection.investmentProgramAmountEur,
    minimumConcessionRemunerationEur:
        str.concessions.basicData.contractSection
            .minimumConcessionRemunerationEur,
    concessionPaymentsEur:
        str.concessions.basicData.contractSection.concessionPaymentsEur,
    euFundedProject: str.concessions.basicData.euFundingSection.euFundedProject,
    euProjectInformation:
        str.concessions.basicData.euFundingSection.euProjectInformation,
    objectShortDescription:
        str.concessions.basicData.objectSection.shortDescription,
    concessionTerritory:
        str.concessions.basicData.objectSection.concessionTerritory,
    geoLat: str.concessions.basicData.objectSection.geoLat,
    geoLng: str.concessions.basicData.objectSection.geoLng,
    concessionaireName: str.concessions.basicData.concessionaireSection.name,
    concessionaireRegistrationData:
        str.concessions.basicData.concessionaireSection.registrationData,
    concessionaireNationality:
        str.concessions.basicData.concessionaireSection.nationality,
    concessionaireIsGroup:
        str.concessions.basicData.concessionaireSection.isGroup,
    concessionaireGroupMembers:
        str.concessions.basicData.concessionaireSection.groupMembers,
    concessionaireGroupRepresentative:
        str.concessions.basicData.concessionaireSection.groupRepresentative,
    contractValueEur:
        str.concessions.basicData.contractSection.contractValueEur,
    contractSignedOn:
        str.concessions.basicData.contractSection.contractSignedOn,
    contractStartsOn:
        str.concessions.basicData.contractSection.contractStartsOn,
    contractDurationMonths:
        str.concessions.basicData.contractSection.contractDurationMonths,
};

export const concessionSubjectTypeLabels: Readonly<
    Record<ConcessionSubjectType, Keyword>
> = {
    [ConcessionSubjectType.Construction]:
        str.concessions.subjectType.construction,
    [ConcessionSubjectType.Services]: str.concessions.subjectType.services,
    [ConcessionSubjectType.Use]: str.concessions.subjectType.use,
    [ConcessionSubjectType.MineralWater]:
        str.concessions.subjectType.mineralWater,
    [ConcessionSubjectType.SeaBeach]: str.concessions.subjectType.seaBeach,
    [ConcessionSubjectType.UndergroundResources]:
        str.concessions.subjectType.undergroundResources,
    [ConcessionSubjectType.NaturalResources]:
        str.concessions.subjectType.naturalResources,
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

export const concessionConstructionSubTypeLabels: Readonly<
    Record<string, Keyword>
> = {
    [ConcessionConstructionSubType.NewBuild]:
        str.concessions.basicData.constructionSubTypes.newBuild,
    [ConcessionConstructionSubType.Reconstruction]:
        str.concessions.basicData.constructionSubTypes.reconstruction,
    [ConcessionConstructionSubType.Maintenance]:
        str.concessions.basicData.constructionSubTypes.maintenance,
    [ConcessionConstructionSubType.Services101]:
        str.concessions.basicData.constructionSubTypes.services101,
    [ConcessionConstructionSubType.SocialAnnex3]:
        str.concessions.basicData.constructionSubTypes.socialAnnex3,
    [ConcessionConstructionSubType.Business]:
        str.concessions.basicData.constructionSubTypes.business,
};

export const concessionServicesSubTypeLabels: Readonly<
    Record<string, Keyword>
> = {
    [ConcessionServicesSubType.Construction723]:
        str.concessions.basicData.servicesSubTypes.construction723,
    [ConcessionServicesSubType.SocialAnnex3]:
        str.concessions.basicData.servicesSubTypes.socialAnnex3,
    [ConcessionServicesSubType.Business]:
        str.concessions.basicData.servicesSubTypes.business,
};

export function concessionYesNoLabel(value: boolean): Keyword {
    return value ? str.concessions.basicData.yes : str.concessions.basicData.no;
}

export const awardedParticipantRankLabels: Readonly<
    Record<AwardedParticipantRank, Keyword>
> = {
    [AwardedParticipantRank.FirstRanked]:
        str.concessions.basicData.awardDecisionSection
            .awardedParticipantRankFirstRanked,
    [AwardedParticipantRank.SecondRanked]:
        str.concessions.basicData.awardDecisionSection
            .awardedParticipantRankSecondRanked,
    [AwardedParticipantRank.Other]:
        str.concessions.basicData.awardDecisionSection
            .awardedParticipantRankOther,
};
