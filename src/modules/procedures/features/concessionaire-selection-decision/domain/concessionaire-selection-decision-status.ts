export const ConcessionaireSelectionDecisionStatus = {
    Draft: "DRAFT",
    ReadyForDownload: "READY_FOR_DOWNLOAD",
    ReadyForSign: "READY_FOR_SIGN",
    Signed: "SIGNED",
} as const;

export type ConcessionaireSelectionDecisionStatus =
    (typeof ConcessionaireSelectionDecisionStatus)[keyof typeof ConcessionaireSelectionDecisionStatus];
