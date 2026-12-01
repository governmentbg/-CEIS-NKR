import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { TerminationInfoLaw } from "./termination-info-law";

export const ConcessionTerminationLegalBasis = {
    TermExpiration: "TERM_EXPIRATION",
    Insolvency: "INSOLVENCY",
    MutualAgreement: "MUTUAL_AGREEMENT",
    PublicSafetyRisk: "PUBLIC_SAFETY_RISK",
    OtherContractualGround: "OTHER_CONTRACTUAL_GROUND",
    ObjectiveImpossibility: "OBJECTIVE_IMPOSSIBILITY",
    CourtArbitrationDecision: "COURT_ARBITRATION_DECISION",
    MiningNotStarted: "MINING_NOT_STARTED",
    ConcessionaireTerminated: "CONCESSIONAIRE_TERMINATED",
    StateEnterpriseTerminated: "STATE_ENTERPRISE_TERMINATED",
    StateEnterpriseProhibitionBreach: "STATE_ENTERPRISE_PROHIBITION_BREACH",
    StateEnterpriseOtherCondition: "STATE_ENTERPRISE_OTHER_CONDITION",
    SuspensionCauseNotRemoved: "SUSPENSION_CAUSE_NOT_REMOVED",
    EnvironmentalRequirementsBreach: "ENVIRONMENTAL_REQUIREMENTS_BREACH",
    Other: "OTHER",
    ExclusionAtSigning: "EXCLUSION_AT_SIGNING",
    ObjectDestroyed: "OBJECT_DESTROYED",
    CompanyTerminated: "COMPANY_TERMINATED",
    CourtTermination: "COURT_TERMINATION",
    ExclusionNotReported: "EXCLUSION_NOT_REPORTED",
    ExclusionMeasuresNotTaken: "EXCLUSION_MEASURES_NOT_TAKEN",
    RestructuringWithoutConsent: "RESTRUCTURING_WITHOUT_CONSENT",
    RestructuringConsentRefused: "RESTRUCTURING_CONSENT_REFUSED",
    ContractBreach: "CONTRACT_BREACH",
    OtherLegalGround: "OTHER_LEGAL_GROUND",
    ContractInvalid: "CONTRACT_INVALID",
} as const;

export type ConcessionTerminationLegalBasis =
    (typeof ConcessionTerminationLegalBasis)[keyof typeof ConcessionTerminationLegalBasis];

// One enum serves both laws, but each law allows only its own grounds, listed in
// the order of its образец.
export const legalBasesByLaw: Readonly<
    Record<TerminationInfoLaw, readonly ConcessionTerminationLegalBasis[]>
> = {
    [ConcessionLaw.Zpb]: [
        ConcessionTerminationLegalBasis.TermExpiration,
        ConcessionTerminationLegalBasis.ObjectiveImpossibility,
        ConcessionTerminationLegalBasis.Insolvency,
        ConcessionTerminationLegalBasis.MutualAgreement,
        ConcessionTerminationLegalBasis.CourtArbitrationDecision,
        ConcessionTerminationLegalBasis.MiningNotStarted,
        ConcessionTerminationLegalBasis.OtherContractualGround,
        ConcessionTerminationLegalBasis.ConcessionaireTerminated,
        ConcessionTerminationLegalBasis.StateEnterpriseTerminated,
        ConcessionTerminationLegalBasis.StateEnterpriseProhibitionBreach,
        ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition,
        ConcessionTerminationLegalBasis.SuspensionCauseNotRemoved,
        ConcessionTerminationLegalBasis.PublicSafetyRisk,
        ConcessionTerminationLegalBasis.EnvironmentalRequirementsBreach,
        ConcessionTerminationLegalBasis.Other,
    ],
    [ConcessionLaw.Zuchk]: [
        ConcessionTerminationLegalBasis.TermExpiration,
        ConcessionTerminationLegalBasis.ExclusionAtSigning,
        ConcessionTerminationLegalBasis.ObjectDestroyed,
        ConcessionTerminationLegalBasis.CompanyTerminated,
        ConcessionTerminationLegalBasis.Insolvency,
        ConcessionTerminationLegalBasis.CourtTermination,
        ConcessionTerminationLegalBasis.PublicSafetyRisk,
        ConcessionTerminationLegalBasis.ExclusionNotReported,
        ConcessionTerminationLegalBasis.ExclusionMeasuresNotTaken,
        ConcessionTerminationLegalBasis.RestructuringWithoutConsent,
        ConcessionTerminationLegalBasis.RestructuringConsentRefused,
        ConcessionTerminationLegalBasis.MutualAgreement,
        ConcessionTerminationLegalBasis.ContractBreach,
        ConcessionTerminationLegalBasis.OtherLegalGround,
        ConcessionTerminationLegalBasis.OtherContractualGround,
        ConcessionTerminationLegalBasis.ContractInvalid,
    ],
};

export function isLegalBasisAllowedForLaw(
    law: TerminationInfoLaw,
    value: string,
): value is ConcessionTerminationLegalBasis {
    return legalBasesByLaw[law].includes(
        value as ConcessionTerminationLegalBasis,
    );
}
