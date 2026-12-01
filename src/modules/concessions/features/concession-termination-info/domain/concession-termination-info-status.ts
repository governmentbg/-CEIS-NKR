export const ConcessionTerminationInfoStatus = {
    Draft: "DRAFT",
    ReadyForDownload: "READY_FOR_DOWNLOAD",
    ReadyForSign: "READY_FOR_SIGN",
    Signed: "SIGNED",
    Published: "PUBLISHED",
} as const;

export type ConcessionTerminationInfoStatus =
    (typeof ConcessionTerminationInfoStatus)[keyof typeof ConcessionTerminationInfoStatus];
