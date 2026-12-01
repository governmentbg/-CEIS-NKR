// Mirrors the linked publication form's lifecycle status so callers can filter
// links without loading every form. The publication form remains the source of
// truth.
export const ConcessionPublicationStatus = {
    Draft: "draft",
    ReadyToSubmit: "ready_to_submit",
    Submitting: "submitting",
    Submitted: "submitted",
    Published: "published",
    PublicationFailed: "publication_failed",
} as const;

export type ConcessionPublicationStatus =
    (typeof ConcessionPublicationStatus)[keyof typeof ConcessionPublicationStatus];
