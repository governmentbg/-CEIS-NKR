import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionTerminationBreachingParty } from "../domain/concession-termination-breaching-party";
import { ConcessionTerminationInfoStatus } from "../domain/concession-termination-info-status";
import { ConcessionTerminationLegalBasis } from "../domain/concession-termination-legal-basis";
import type { TerminationInfoLaw } from "../domain/termination-info-law";

const terminationInfo = str.concessions.terminationInfo;
const zpb = terminationInfo.legalBasis.zpb;
const zuchk = terminationInfo.legalBasis.zuchk;

export const terminationInfoStatusKeyword: Record<
    ConcessionTerminationInfoStatus,
    Keyword
> = {
    [ConcessionTerminationInfoStatus.Draft]: terminationInfo.statuses.draft,
    [ConcessionTerminationInfoStatus.ReadyForDownload]:
        terminationInfo.statuses.readyForDownload,
    [ConcessionTerminationInfoStatus.ReadyForSign]:
        terminationInfo.statuses.readyForSign,
    [ConcessionTerminationInfoStatus.Signed]: terminationInfo.statuses.signed,
    [ConcessionTerminationInfoStatus.Published]:
        terminationInfo.statuses.published,
};

export const legalBasisKeywordByLaw: Record<
    TerminationInfoLaw,
    Partial<Record<ConcessionTerminationLegalBasis, Keyword>>
> = {
    [ConcessionLaw.Zpb]: {
        [ConcessionTerminationLegalBasis.TermExpiration]: zpb.termExpiration,
        [ConcessionTerminationLegalBasis.ObjectiveImpossibility]:
            zpb.objectiveImpossibility,
        [ConcessionTerminationLegalBasis.Insolvency]: zpb.insolvency,
        [ConcessionTerminationLegalBasis.MutualAgreement]: zpb.mutualAgreement,
        [ConcessionTerminationLegalBasis.CourtArbitrationDecision]:
            zpb.courtArbitrationDecision,
        [ConcessionTerminationLegalBasis.MiningNotStarted]:
            zpb.miningNotStarted,
        [ConcessionTerminationLegalBasis.OtherContractualGround]:
            zpb.otherContractualGround,
        [ConcessionTerminationLegalBasis.ConcessionaireTerminated]:
            zpb.concessionaireTerminated,
        [ConcessionTerminationLegalBasis.StateEnterpriseTerminated]:
            zpb.stateEnterpriseTerminated,
        [ConcessionTerminationLegalBasis.StateEnterpriseProhibitionBreach]:
            zpb.stateEnterpriseProhibitionBreach,
        [ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition]:
            zpb.stateEnterpriseOtherCondition,
        [ConcessionTerminationLegalBasis.SuspensionCauseNotRemoved]:
            zpb.suspensionCauseNotRemoved,
        [ConcessionTerminationLegalBasis.PublicSafetyRisk]:
            zpb.publicSafetyRisk,
        [ConcessionTerminationLegalBasis.EnvironmentalRequirementsBreach]:
            zpb.environmentalRequirementsBreach,
        [ConcessionTerminationLegalBasis.Other]: zpb.other,
    },
    [ConcessionLaw.Zuchk]: {
        [ConcessionTerminationLegalBasis.TermExpiration]: zuchk.termExpiration,
        [ConcessionTerminationLegalBasis.ExclusionAtSigning]:
            zuchk.exclusionAtSigning,
        [ConcessionTerminationLegalBasis.ObjectDestroyed]:
            zuchk.objectDestroyed,
        [ConcessionTerminationLegalBasis.CompanyTerminated]:
            zuchk.companyTerminated,
        [ConcessionTerminationLegalBasis.Insolvency]: zuchk.insolvency,
        [ConcessionTerminationLegalBasis.CourtTermination]:
            zuchk.courtTermination,
        [ConcessionTerminationLegalBasis.PublicSafetyRisk]:
            zuchk.publicSafetyRisk,
        [ConcessionTerminationLegalBasis.ExclusionNotReported]:
            zuchk.exclusionNotReported,
        [ConcessionTerminationLegalBasis.ExclusionMeasuresNotTaken]:
            zuchk.exclusionMeasuresNotTaken,
        [ConcessionTerminationLegalBasis.RestructuringWithoutConsent]:
            zuchk.restructuringWithoutConsent,
        [ConcessionTerminationLegalBasis.RestructuringConsentRefused]:
            zuchk.restructuringConsentRefused,
        [ConcessionTerminationLegalBasis.MutualAgreement]:
            zuchk.mutualAgreement,
        [ConcessionTerminationLegalBasis.ContractBreach]: zuchk.contractBreach,
        [ConcessionTerminationLegalBasis.OtherLegalGround]:
            zuchk.otherLegalGround,
        [ConcessionTerminationLegalBasis.OtherContractualGround]:
            zuchk.otherContractualGround,
        [ConcessionTerminationLegalBasis.ContractInvalid]:
            zuchk.contractInvalid,
    },
};

export const breachingPartyKeyword: Record<
    ConcessionTerminationBreachingParty,
    Keyword
> = {
    [ConcessionTerminationBreachingParty.Concessionaire]:
        terminationInfo.breachingParties.concessionaire,
    [ConcessionTerminationBreachingParty.Grantor]:
        terminationInfo.breachingParties.grantor,
};
