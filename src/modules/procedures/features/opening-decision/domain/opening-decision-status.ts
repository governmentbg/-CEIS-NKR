export const OpeningDecisionStatus = {
    Draft: "DRAFT",
    ReadyForApproval: "READY_FOR_APPROVAL",
    SentForApproval: "SENT_FOR_APPROVAL",
    Approved: "APPROVED",
    ReadyForSign: "READY_FOR_SIGN",
    Signed: "SIGNED",
} as const;

export type OpeningDecisionStatus =
    (typeof OpeningDecisionStatus)[keyof typeof OpeningDecisionStatus];
