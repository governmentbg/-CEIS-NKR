export const TerminationDecisionDocumentStatus = {
    Active: "ACTIVE",
    Archived: "ARCHIVED",
} as const;

export type TerminationDecisionDocumentStatus =
    (typeof TerminationDecisionDocumentStatus)[keyof typeof TerminationDecisionDocumentStatus];
