import "server-only";

import { concessionAuthorizationService } from "../../../../concession-authorization-service";
// Imported by file path rather than the publication feature's barrel: that
// feature already depends on this one, and this use case is exported from the
// feature's index, so routing the back-edge through the barrel would make the
// feature dependency graph cyclic.
import { isConcessionSubjectLockedByAwardNotice } from "../../../concession-publication/application/is-concession-subject-locked";
import type { ConcessionBasicData } from "../../infrastructure/models/concession-read-models";
import { getAmendmentTermContext } from "../get-amendment-term-context/get-amendment-term-context";
import { getConcession } from "../get-concession/get-concession";

export async function getConcessionBasicData(
    concessionId: string,
): Promise<ConcessionBasicData | null> {
    const concession = await getConcession(concessionId);

    if (!concession) {
        return null;
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const [isSubjectLocked, amendmentTermContext] = await Promise.all([
        isConcessionSubjectLockedByAwardNotice(concession),
        getAmendmentTermContext(concession),
    ]);

    return {
        id: concession.id,
        concedentOrganizationId: concession.concedentOrganizationId,
        law: concession.law,
        origin: concession.origin,
        isAmendment: concession.isAmendment,
        isMigrated: concession.isMigrated,
        isAwaitingEnrichment: concession.isAwaitingEnrichment,
        isEnrichedThroughWorkingCopy: concession.isEnrichedThroughWorkingCopy,
        isSubjectChosen: concession.isSubjectChosen,
        isSubjectLocked,
        isAwardedParticipantRankRequired:
            concession.isAwardedParticipantRankRequired,
        isAboveEuropeanThreshold: concession.isAboveEuropeanThreshold,
        status: concession.status,
        procedureId: concession.procedureId,
        concessionName: concession.concessionName,
        concedentName: concession.concedentName,
        jointConcedents: concession.jointConcedents,
        concessionSubjectType: concession.concessionSubjectType,
        constructionSubTypes: concession.constructionSubTypes,
        servicesSubTypes: concession.servicesSubTypes,
        subjectShortDescription: concession.subjectShortDescription,
        objectShortDescription: concession.objectShortDescription,
        concessionTerritory: concession.concessionTerritory,
        placesOfPerformance: concession.placesOfPerformance,
        geoLat: concession.geoLat,
        geoLng: concession.geoLng,
        awardDecisionNumber: concession.awardDecisionNumber,
        awardDecisionDate: concession.awardDecisionDate,
        awardedParticipantRank: concession.awardedParticipantRank,
        awardedParticipantRankOtherExplanation:
            concession.awardedParticipantRankOtherExplanation,
        mainCpvCode: concession.mainCpvCode,
        additionalCpvCodes: concession.additionalCpvCodes,
        estimatedValueEur: concession.estimatedValueEur,
        estimatedValueBgn: concession.estimatedValueBgn,
        worksVolume: concession.worksVolume,
        services: concession.services.map((service) => ({
            key: service.key,
            name: service.name,
            cpvCode: service.cpvCode,
            priceEur: service.priceEur,
            priceBgn: service.priceBgn ?? null,
        })),
        economicActivities: concession.economicActivities,
        investmentProgramAmountEur: concession.investmentProgramAmountEur,
        investmentProgramAmountBgn: concession.investmentProgramAmountBgn,
        minimumConcessionRemunerationEur:
            concession.minimumConcessionRemunerationEur,
        minimumConcessionRemunerationBgn:
            concession.minimumConcessionRemunerationBgn,
        concessionPaymentsEur: concession.concessionPaymentsEur,
        concessionPaymentsBgn: concession.concessionPaymentsBgn,
        euFundedProject: concession.euFundedProject,
        euProjectInformation: concession.euProjectInformation,
        concessionaireName: concession.concessionaireName,
        concessionaireRegistrationData:
            concession.concessionaireRegistrationData,
        concessionaireNationality: concession.concessionaireNationality,
        concessionaireIsGroup: concession.concessionaireIsGroup,
        concessionaireGroupMembers: concession.concessionaireGroupMembers,
        concessionaireGroupRepresentative:
            concession.concessionaireGroupRepresentative,
        contractValueEur: concession.contractValueEur,
        contractValueBgn: concession.contractValueBgn,
        contractSignedOn: concession.contractSignedOn,
        contractStartsOn: concession.contractStartsOn,
        contractDurationMonths: concession.contractDurationMonths,
        contractEndsOn: concession.contractEndsOn,
        contractTermLimit: concession.contractTermLimit(
            amendmentTermContext.originalContractDurationMonths ?? null,
        ),
    };
}
