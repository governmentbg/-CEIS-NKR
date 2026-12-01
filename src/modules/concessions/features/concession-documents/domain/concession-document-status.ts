export const ConcessionDocumentStatus = {
    Active: "ACTIVE",
    Deleted: "DELETED",
} as const;

export type ConcessionDocumentStatus =
    (typeof ConcessionDocumentStatus)[keyof typeof ConcessionDocumentStatus];
