export const PublicationFormSubmissionStatus = {
    Validating: "validating",
    ValidationFailed: "validation_failed",
    Submitting: "submitting",
    Submitted: "submitted",
    Publishing: "publishing",
    Published: "published",
    PublicationFailed: "publication_failed",
    Rejected: "rejected",
    Failed: "failed",
    // The officer took the notice back while it awaited their own confirmation.
    // Distinct from Failed and Rejected on purpose: the submission row is the
    // audit record for a security-sensitive lifecycle, and recording a
    // deliberate withdrawal as a failure would leave an auditor unable to tell
    // it from a publication that actually went wrong.
    Withdrawn: "withdrawn",
} as const;

export type PublicationFormSubmissionStatus =
    (typeof PublicationFormSubmissionStatus)[keyof typeof PublicationFormSubmissionStatus];

export function isValidPublicationFormSubmissionStatus(
    value: string,
): value is PublicationFormSubmissionStatus {
    return Object.values(PublicationFormSubmissionStatus).includes(
        value as PublicationFormSubmissionStatus,
    );
}

export function isTerminalPublicationFormSubmissionStatus(
    value: PublicationFormSubmissionStatus,
): boolean {
    return (
        value === PublicationFormSubmissionStatus.ValidationFailed ||
        value === PublicationFormSubmissionStatus.PublicationFailed ||
        value === PublicationFormSubmissionStatus.Rejected ||
        value === PublicationFormSubmissionStatus.Failed ||
        value === PublicationFormSubmissionStatus.Withdrawn ||
        value === PublicationFormSubmissionStatus.Published
    );
}
