export const ProcedureBatchPreliminaryControlDocumentStatus = {
    Active: "ACTIVE",
    Archived: "ARCHIVED",
} as const;

export type ProcedureBatchPreliminaryControlDocumentStatus =
    (typeof ProcedureBatchPreliminaryControlDocumentStatus)[keyof typeof ProcedureBatchPreliminaryControlDocumentStatus];
