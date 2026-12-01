export const TerminationDecisionStatus = {
    Draft: "DRAFT",
    ReadyForApproval: "READY_FOR_APPROVAL",
    SentForApproval: "SENT_FOR_APPROVAL",
    Approved: "APPROVED",
    ReadyForSign: "READY_FOR_SIGN",
    Signed: "SIGNED",
} as const;

export type TerminationDecisionStatus =
    (typeof TerminationDecisionStatus)[keyof typeof TerminationDecisionStatus];
