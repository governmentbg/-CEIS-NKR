import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import type { ConcedentPublicationProfile } from "@/modules/core/contract";
import {
    Concession,
    type ConcessionProps,
} from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import {
    ConcessionPublication,
    type ConcessionPublicationProps,
} from "../../domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";

export function buildConcession(
    overrides: Partial<ConcessionProps> = {},
): Concession {
    return new Concession({
        id: createUuid(),
        concedentOrganizationId: createUuid(),
        origin: ConcessionOrigin.Procedure,
        status: ConcessionStatus.Draft,
        deletedAt: null,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName: "Концесия",
        law: ConcessionLaw.Zk,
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

export function buildConcedentProfile(
    overrides: Partial<ConcedentPublicationProfile> = {},
): ConcedentPublicationProfile {
    return {
        organizationName: "Община Пловдив",
        concedentType: ConcedentType.Municipal,
        settlementName: null,
        nutsCode: null,
        postCode: null,
        streetAddress: null,
        email: null,
        websiteUrl: null,
        phoneNumber: null,
        faxNumber: null,
        serviceContact: {
            serviceName: null,
            settlementId: null,
            nutsCode: null,
            postCode: null,
            streetAddress: null,
            email: null,
            websiteUrl: null,
            phoneNumber: null,
            faxNumber: null,
        },
        ...overrides,
    };
}

export function buildConcessionPublication(
    overrides: Partial<ConcessionPublicationProps> = {},
): ConcessionPublication {
    return new ConcessionPublication({
        id: createUuid(),
        concessionId: createUuid(),
        publicationFormId: createUuid(),
        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
        kind: ConcessionPublicationKind.AwardNotice,
        status: ConcessionPublicationStatus.Draft,
        correctsPublicationId: null,
        noticeIdentifier: null,
        publicationNumber: null,
        publishedAt: null,
        stateGazetteIssueNumber: null,
        stateGazetteIssueDate: null,
        stateGazetteIssueDeferredAt: null,
        modificationGround: null,
        ...overrides,
    });
}
