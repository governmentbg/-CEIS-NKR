export const ProcedureDocumentStatus = {
    Active: "ACTIVE",
    Deleted: "DELETED",
} as const;

export type ProcedureDocumentStatus =
    (typeof ProcedureDocumentStatus)[keyof typeof ProcedureDocumentStatus];
