export const ConcessionaireSelectionDecisionKind = {
    FirstRanked: "FIRST_RANKED",
    SecondRanked: "SECOND_RANKED",
} as const;

export type ConcessionaireSelectionDecisionKind =
    (typeof ConcessionaireSelectionDecisionKind)[keyof typeof ConcessionaireSelectionDecisionKind];
