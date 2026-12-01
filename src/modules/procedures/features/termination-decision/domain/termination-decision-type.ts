export const TerminationDecisionType = {
    TerminateOnly: "TERMINATE_ONLY",
    TerminateAndRepeatProcedure: "TERMINATE_AND_REPEAT_PROCEDURE",
    TerminateAndNewProcedure: "TERMINATE_AND_NEW_PROCEDURE",
} as const;

export type TerminationDecisionType =
    (typeof TerminationDecisionType)[keyof typeof TerminationDecisionType];

export function isValidTerminationDecisionType(
    value: string,
): value is TerminationDecisionType {
    return Object.values(TerminationDecisionType).includes(
        value as TerminationDecisionType,
    );
}
