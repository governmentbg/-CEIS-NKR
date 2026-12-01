import { ConcedentType } from "./concedent-type";

// The grantor a concession decision is issued by: the concedent conducting the
// procedure, or — for a joint concession (чл. 17, ал. 6 ЗК) — the agreement
// between its concedents, whatever type the one conducting it happens to be.
const jointGrantorType = "joint";

export type GrantorType = ConcedentType | typeof jointGrantorType;

export function toGrantorType(
    concedentType: ConcedentType,
    isJointProcedure: boolean,
): GrantorType {
    return isJointProcedure ? jointGrantorType : concedentType;
}

// The чл. 17 clause every concession decision cites for its grantor.
//
// Raw Bulgarian rather than keywords — this is the text of a published act, not
// interface copy (docs/localization.md, "Exceptions").
export const article17ClauseByGrantorType: Record<GrantorType, string> = {
    [ConcedentType.State]: "чл. 17, ал. 4 от Закона за концесиите",
    [ConcedentType.Municipal]: "чл. 17, ал. 5 от Закона за концесиите",
    [jointGrantorType]: "чл. 17, ал. 6 от Закона за концесиите",
};
