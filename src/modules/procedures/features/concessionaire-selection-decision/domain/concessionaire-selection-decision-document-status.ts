export const ConcessionaireSelectionDecisionDocumentStatus = {
    Active: "ACTIVE",
    Archived: "ARCHIVED",
} as const;

export type ConcessionaireSelectionDecisionDocumentStatus =
    (typeof ConcessionaireSelectionDecisionDocumentStatus)[keyof typeof ConcessionaireSelectionDecisionDocumentStatus];
