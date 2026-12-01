export const RepeatProcedureConditionType = {
    SameConditionsExceptDeadlines: "SAME_CONDITIONS_EXCEPT_DEADLINES",
    WithApprovedChanges: "WITH_APPROVED_CHANGES",
} as const;

export type RepeatProcedureConditionType =
    (typeof RepeatProcedureConditionType)[keyof typeof RepeatProcedureConditionType];

export function isValidRepeatProcedureConditionType(
    value: string,
): value is RepeatProcedureConditionType {
    return Object.values(RepeatProcedureConditionType).includes(
        value as RepeatProcedureConditionType,
    );
}
