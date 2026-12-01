// Mirrors the linked publication form's lifecycle status so callers can filter
// reports without loading every form. The publication form remains the source
// of truth; the values are the shared enum's, restated here because a domain
// file may reach only its own domain and the shared domain primitives.
export const ConcessionExecutionInfoStatus = {
    Draft: "draft",
    ReadyToSubmit: "ready_to_submit",
    Submitting: "submitting",
    Submitted: "submitted",
    Published: "published",
    PublicationFailed: "publication_failed",
} as const;

export type ConcessionExecutionInfoStatus =
    (typeof ConcessionExecutionInfoStatus)[keyof typeof ConcessionExecutionInfoStatus];
