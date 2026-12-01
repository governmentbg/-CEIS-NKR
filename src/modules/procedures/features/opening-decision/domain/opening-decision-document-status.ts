export const OpeningDecisionDocumentStatus = {
    Active: "ACTIVE",
    Archived: "ARCHIVED",
} as const;

export type OpeningDecisionDocumentStatus =
    (typeof OpeningDecisionDocumentStatus)[keyof typeof OpeningDecisionDocumentStatus];
