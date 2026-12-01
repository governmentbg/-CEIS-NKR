export const ProcedureComplaintDecisionType = {
    Decision: "DECISION",
    Ruling: "RULING",
} as const;

export type ProcedureComplaintDecisionType =
    (typeof ProcedureComplaintDecisionType)[keyof typeof ProcedureComplaintDecisionType];

export function isValidProcedureComplaintDecisionType(
    value: string,
): value is ProcedureComplaintDecisionType {
    return Object.values(ProcedureComplaintDecisionType).includes(
        value as ProcedureComplaintDecisionType,
    );
}
