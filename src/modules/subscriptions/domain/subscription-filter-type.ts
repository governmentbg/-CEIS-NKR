export const SubscriptionFilterType = {
    NewProcedures: "NEW_PROCEDURES",
    ProcedureChanges: "PROCEDURE_CHANGES",
    NewConcessions: "NEW_CONCESSIONS",
    ConcessionChanges: "CONCESSION_CHANGES",
} as const;

export type SubscriptionFilterType =
    (typeof SubscriptionFilterType)[keyof typeof SubscriptionFilterType];
