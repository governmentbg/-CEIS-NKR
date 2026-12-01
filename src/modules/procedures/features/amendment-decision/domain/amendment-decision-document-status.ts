export const AmendmentDecisionDocumentStatus = {
    Active: "ACTIVE",
    Archived: "ARCHIVED",
} as const;

export type AmendmentDecisionDocumentStatus =
    (typeof AmendmentDecisionDocumentStatus)[keyof typeof AmendmentDecisionDocumentStatus];
