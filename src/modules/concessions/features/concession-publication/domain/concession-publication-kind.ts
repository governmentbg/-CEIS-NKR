// The award notice announces the concession; the amendment notice announces a
// change to one already in force. Corrigendum, termination and completion
// notices are added by the ADRs that introduce them.
export const ConcessionPublicationKind = {
    AwardNotice: "AWARD_NOTICE",
    AmendmentNotice: "AMENDMENT_NOTICE",
} as const;

export type ConcessionPublicationKind =
    (typeof ConcessionPublicationKind)[keyof typeof ConcessionPublicationKind];
