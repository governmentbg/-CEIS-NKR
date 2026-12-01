export const ProcedurePublicationStatus = {
    Draft: "draft",
    ReadyToSubmit: "ready_to_submit",
    Submitting: "submitting",
    Submitted: "submitted",
    Published: "published",
    PublicationFailed: "publication_failed",
} as const;

export type ProcedurePublicationStatus =
    (typeof ProcedurePublicationStatus)[keyof typeof ProcedurePublicationStatus];
