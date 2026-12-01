export const PublicationFormStatus = {
    Draft: "draft",
    ReadyToSubmit: "ready_to_submit",
    Submitting: "submitting",
    Submitted: "submitted",
    Published: "published",
    PublicationFailed: "publication_failed",
} as const;

export type PublicationFormStatus =
    (typeof PublicationFormStatus)[keyof typeof PublicationFormStatus];

export function isValidPublicationFormStatus(
    value: string,
): value is PublicationFormStatus {
    return Object.values(PublicationFormStatus).includes(
        value as PublicationFormStatus,
    );
}

export function isPublicationFormEditable(
    status: PublicationFormStatus,
): boolean {
    return (
        status === PublicationFormStatus.Draft ||
        status === PublicationFormStatus.ReadyToSubmit ||
        status === PublicationFormStatus.PublicationFailed
    );
}

// The publication check ends a submitted notice in one of two failure statuses
// (see check-pending-publications): PublicationFailed when the provider's
// validation refused it, and ReadyToSubmit when the provider stopped/rejected
// it and the form reopened for another attempt. Both count — reacting only to
// PublicationFailed would strand a stopped notice's owner in PendingPublication
// forever.
//
// ReadyToSubmit is also the ordinary status a draft form reaches when it is
// validated before publishing, so the destination status alone cannot tell the
// two apart. Only an attempt that was already in flight can have failed, so the
// transition is read instead: reopening comes from Submitting or Submitted,
// while the validation checkpoint comes from Draft or PublicationFailed. Reading
// the destination alone sent a procedure back to Draft whenever the checkpoint
// event was handled after its author had already published — the queue makes
// that ordering possible — leaving the published notice unable to open for
// submissions.
//
// Shared rather than duplicated per owner module: every consumer must read the
// transition the same way, and a second copy of this rule drifting is the bug
// itself.
const attemptInFlightStatuses: ReadonlySet<PublicationFormStatus> = new Set([
    PublicationFormStatus.Submitting,
    PublicationFormStatus.Submitted,
]);

// A withdrawal reopens the form on the same Submitted -> ReadyToSubmit
// transition a stopped notice does, so the transition alone cannot tell them
// apart either. The withdrawing use case returns its own concession in its own
// transaction, and a handler doing it again would be racing that write, so the
// caller says which case it is holding rather than each owner module
// re-deriving it.
export function isFailedPublicationAttempt(
    status: PublicationFormStatus,
    previousStatus: PublicationFormStatus | null,
    isWithdrawn = false,
): boolean {
    if (status === PublicationFormStatus.PublicationFailed) {
        return true;
    }

    if (isWithdrawn) {
        return false;
    }

    return (
        status === PublicationFormStatus.ReadyToSubmit &&
        previousStatus !== null &&
        attemptInFlightStatuses.has(previousStatus)
    );
}
