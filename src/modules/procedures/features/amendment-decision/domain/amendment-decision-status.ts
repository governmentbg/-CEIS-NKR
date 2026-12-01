export const AmendmentDecisionStatus = {
    Draft: "DRAFT",
    ReadyForDownload: "READY_FOR_DOWNLOAD",
    ReadyForSign: "READY_FOR_SIGN",
    Signed: "SIGNED",
} as const;

export type AmendmentDecisionStatus =
    (typeof AmendmentDecisionStatus)[keyof typeof AmendmentDecisionStatus];
