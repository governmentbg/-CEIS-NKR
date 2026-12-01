/**
 * The document types the public registry file may show, and the kinds of notice
 * it may list. Both are declared locally rather than imported from the
 * concessions module, for the same reason the register declares its own status
 * set: what the public sees is this module's contract with the public, not a
 * detail borrowed from the workspace.
 */
export const PublicConcessionDocumentType = {
    ContractOriginal: "CONTRACT_ORIGINAL",
    ContractAnnex: "CONTRACT_ANNEX",
    SelectionDecision: "SELECTION_DECISION",
    GrantDecision: "GRANT_DECISION",
    AmendmentDecision: "AMENDMENT_DECISION",
    AmendmentAgreement: "AMENDMENT_AGREEMENT",
    AmendmentAgreementAnnex: "AMENDMENT_AGREEMENT_ANNEX",
    AmendmentDirectorateOpinion: "AMENDMENT_DIRECTORATE_OPINION",
    AmendmentRecommendationsReport: "AMENDMENT_RECOMMENDATIONS_REPORT",
    SubcontractingInfo: "SUBCONTRACTING_INFO",
    ContractExecutionInfo: "CONTRACT_EXECUTION_INFO",
    TerminationAct: "TERMINATION_ACT",
    HandoverProtocol: "HANDOVER_PROTOCOL",
    TerminationOther: "TERMINATION_OTHER",
    Other: "OTHER",
} as const;

export type PublicConcessionDocumentType =
    (typeof PublicConcessionDocumentType)[keyof typeof PublicConcessionDocumentType];

/**
 * Section order on the page, following the life of the contract: the contract
 * itself, the decisions that granted it, the documents of an amendment, the
 * information filed while it runs, and the documents that ended it. Declared as
 * a list rather than derived from the object so the reading order of the
 * registry file is explicit and stable.
 */
export const publicConcessionDocumentTypeOrder: readonly PublicConcessionDocumentType[] =
    [
        PublicConcessionDocumentType.ContractOriginal,
        PublicConcessionDocumentType.ContractAnnex,
        PublicConcessionDocumentType.SelectionDecision,
        PublicConcessionDocumentType.GrantDecision,
        PublicConcessionDocumentType.AmendmentDecision,
        PublicConcessionDocumentType.AmendmentAgreement,
        PublicConcessionDocumentType.AmendmentAgreementAnnex,
        PublicConcessionDocumentType.AmendmentDirectorateOpinion,
        PublicConcessionDocumentType.AmendmentRecommendationsReport,
        PublicConcessionDocumentType.SubcontractingInfo,
        PublicConcessionDocumentType.ContractExecutionInfo,
        PublicConcessionDocumentType.TerminationAct,
        PublicConcessionDocumentType.HandoverProtocol,
        PublicConcessionDocumentType.TerminationOther,
        PublicConcessionDocumentType.Other,
    ];

export const PublicConcessionPublicationKind = {
    AwardNotice: "AWARD_NOTICE",
    AmendmentNotice: "AMENDMENT_NOTICE",
} as const;

export type PublicConcessionPublicationKind =
    (typeof PublicConcessionPublicationKind)[keyof typeof PublicConcessionPublicationKind];

export const PublicConcessionSubcontractingContractStatus = {
    PendingEffective: "PENDING_EFFECTIVE",
    Active: "ACTIVE",
    ActivePendingTermination: "ACTIVE_PENDING_TERMINATION",
    Fulfilled: "FULFILLED",
    Expired: "EXPIRED",
    Terminated: "TERMINATED",
} as const;

export type PublicConcessionSubcontractingContractStatus =
    (typeof PublicConcessionSubcontractingContractStatus)[keyof typeof PublicConcessionSubcontractingContractStatus];
