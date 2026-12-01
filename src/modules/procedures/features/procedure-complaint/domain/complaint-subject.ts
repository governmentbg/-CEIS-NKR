export const ComplaintSubject = {
    OpeningDecision: "OPENING_DECISION",
    ConcessionaireSelectionDecision: "CONCESSIONAIRE_SELECTION_DECISION",
    SecondRankConcessionaireSelectionDecision:
        "SECOND_RANK_CONCESSIONAIRE_SELECTION_DECISION",
    TerminationDecision: "TERMINATION_DECISION",
    TerminationWithNewProcedureDecision:
        "TERMINATION_WITH_NEW_PROCEDURE_DECISION",
    TerminationWithRepeatProcedureDecision:
        "TERMINATION_WITH_REPEAT_PROCEDURE_DECISION",
    CommissionExclusionDecision: "COMMISSION_EXCLUSION_DECISION",
    OtherConcedentDecision: "OTHER_CONCEDENT_DECISION",
    Action: "ACTION",
    Inaction: "INACTION",
    CpcDecisionOnMerits: "CPC_DECISION_ON_MERITS",
    CpcRuling: "CPC_RULING",
} as const;

export type ComplaintSubject =
    (typeof ComplaintSubject)[keyof typeof ComplaintSubject];

export function isValidComplaintSubject(
    value: string,
): value is ComplaintSubject {
    return Object.values(ComplaintSubject).includes(value as ComplaintSubject);
}
