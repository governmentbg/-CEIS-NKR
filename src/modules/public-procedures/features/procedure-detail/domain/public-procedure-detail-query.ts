/**
 * The document types the public registry file may show, and the kinds of signed
 * decision it may link to. Both are declared locally rather than imported from
 * the procedures module, for the same reason the register declares its own
 * status set: what the public sees is this module's contract with the public,
 * not a detail borrowed from the workspace.
 */
export const PublicProcedureDocumentType = {
    ConcessionDocumentation: "CONCESSION_DOCUMENTATION",
    DocumentationAnnexes: "DOCUMENTATION_ANNEXES",
    AmendedDocumentation: "AMENDED_DOCUMENTATION",
    AmendedDocumentationAnnexes: "AMENDED_DOCUMENTATION_ANNEXES",
    ConcessionJustification: "CONCESSION_JUSTIFICATION",
    ClarificationsAndInfo: "CLARIFICATIONS_AND_INFO",
    SubmittedComplaints: "SUBMITTED_COMPLAINTS",
    ComplaintDecisions: "COMPLAINT_DECISIONS",
    ProcedureReport: "PROCEDURE_REPORT",
    Other: "OTHER",
} as const;

export type PublicProcedureDocumentType =
    (typeof PublicProcedureDocumentType)[keyof typeof PublicProcedureDocumentType];

/**
 * Section order on the page. Declared as a list rather than derived from the
 * object so the reading order of the registry file is explicit and stable.
 */
export const publicProcedureDocumentTypeOrder: readonly PublicProcedureDocumentType[] =
    [
        PublicProcedureDocumentType.ConcessionDocumentation,
        PublicProcedureDocumentType.DocumentationAnnexes,
        PublicProcedureDocumentType.AmendedDocumentation,
        PublicProcedureDocumentType.AmendedDocumentationAnnexes,
        PublicProcedureDocumentType.ConcessionJustification,
        PublicProcedureDocumentType.ClarificationsAndInfo,
        PublicProcedureDocumentType.SubmittedComplaints,
        PublicProcedureDocumentType.ComplaintDecisions,
        PublicProcedureDocumentType.ProcedureReport,
        PublicProcedureDocumentType.Other,
    ];

/**
 * A signed decision is part of the public registry file once it is signed:
 * signature is the publication act, so there is no per-decision visibility
 * flag to consult. The kind travels in the download URL, which is why the
 * values must match the ones the procedures module validates.
 */
export const PublicSignedDecisionKind = {
    Opening: "OPENING",
    Amendment: "AMENDMENT",
    ConcessionaireSelection: "CONCESSIONAIRE_SELECTION",
    SecondRankConcessionaireSelection: "SECOND_RANK_CONCESSIONAIRE_SELECTION",
    Termination: "TERMINATION",
} as const;

export type PublicSignedDecisionKind =
    (typeof PublicSignedDecisionKind)[keyof typeof PublicSignedDecisionKind];

/** Values mirror the procedures module's termination decision types; they decide the decision's public name. */
export const PublicTerminationDecisionType = {
    TerminateOnly: "TERMINATE_ONLY",
    TerminateAndRepeatProcedure: "TERMINATE_AND_REPEAT_PROCEDURE",
    TerminateAndNewProcedure: "TERMINATE_AND_NEW_PROCEDURE",
} as const;

export type PublicTerminationDecisionType =
    (typeof PublicTerminationDecisionType)[keyof typeof PublicTerminationDecisionType];

export const PublicProcedurePublicationKind = {
    ConcessionNotice: "CONCESSION_NOTICE",
    Corrigendum: "CORRIGENDUM",
} as const;

export type PublicProcedurePublicationKind =
    (typeof PublicProcedurePublicationKind)[keyof typeof PublicProcedurePublicationKind];

/** Values mirror the procedures module's publication document variants. */
export const PublicProcedurePublicationDocumentVariant = {
    Notice: "notice",
    Consolidated: "consolidated",
} as const;

export type PublicProcedurePublicationDocumentVariant =
    (typeof PublicProcedurePublicationDocumentVariant)[keyof typeof PublicProcedurePublicationDocumentVariant];

/** The bodies that rule on a published complaint; values mirror the procedures module's. */
export const PublicComplaintReviewBody = {
    Cpc: "CPC",
    Sac: "SAC",
} as const;

export type PublicComplaintReviewBody =
    (typeof PublicComplaintReviewBody)[keyof typeof PublicComplaintReviewBody];

/** Whether a reviewing body's act is a decision or a ruling; values mirror the procedures module's. */
export const PublicComplaintDecisionType = {
    Decision: "DECISION",
    Ruling: "RULING",
} as const;

export type PublicComplaintDecisionType =
    (typeof PublicComplaintDecisionType)[keyof typeof PublicComplaintDecisionType];
