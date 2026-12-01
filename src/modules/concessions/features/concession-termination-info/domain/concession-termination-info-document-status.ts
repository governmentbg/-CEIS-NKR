export const ConcessionTerminationInfoDocumentStatus = {
    Active: "ACTIVE",
    Archived: "ARCHIVED",
} as const;

export type ConcessionTerminationInfoDocumentStatus =
    (typeof ConcessionTerminationInfoDocumentStatus)[keyof typeof ConcessionTerminationInfoDocumentStatus];
