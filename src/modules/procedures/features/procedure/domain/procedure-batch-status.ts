export const ProcedureBatchStatus = {
    Open: "OPEN",
    Closed: "CLOSED",
} as const;

export type ProcedureBatchStatus =
    (typeof ProcedureBatchStatus)[keyof typeof ProcedureBatchStatus];
