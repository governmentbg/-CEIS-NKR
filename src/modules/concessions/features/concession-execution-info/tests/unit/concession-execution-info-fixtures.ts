import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import {
    Concession,
    type ConcessionProps,
} from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import {
    ConcessionExecutionInfo,
    type ConcessionExecutionInfoProps,
} from "../../domain/concession-execution-info";
import { concessionExecutionInfoFormKey } from "../../domain/concession-execution-info-form-key";
import { ConcessionExecutionInfoStatus } from "../../domain/concession-execution-info-status";

export const fixtureConcessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
export const fixtureConcedentOrganizationId =
    "019ee082-1de6-7000-a92b-01af505a2bb1";
export const fixtureExecutionInfoId = "019ee082-1de6-7000-a92b-01af505a2bc1";
export const fixturePublicationFormId = "019ee082-1de6-7000-a92b-01af505a2bd1";
export const fixtureReportingYear = 2025;

export function buildConcession(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession({
        id: fixtureConcessionId,
        concedentOrganizationId: fixtureConcedentOrganizationId,
        law: ConcessionLaw.Zuchk,
        origin: ConcessionOrigin.SpecialLaw,
        status: ConcessionStatus.Open,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName: "Концесия за морски плаж Централен",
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
        objectShortDescription: null,
        concessionTerritory: null,
        placesOfPerformance: [],
        geoLat: null,
        geoLng: null,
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

export function buildExecutionInfo(
    overrides: Partial<ConcessionExecutionInfoProps> = {},
): ConcessionExecutionInfo {
    return new ConcessionExecutionInfo({
        id: fixtureExecutionInfoId,
        concessionId: fixtureConcessionId,
        publicationFormId: fixturePublicationFormId,
        formKey: concessionExecutionInfoFormKey,
        reportingYear: fixtureReportingYear,
        status: ConcessionExecutionInfoStatus.Draft,
        publishedAt: null,
        ...overrides,
    });
}
