export const ConcessionStatus = {
    Draft: "DRAFT",
    PendingPublication: "PENDING_PUBLICATION",
    // The live state: the notice is out and the concession is in force.
    Open: "OPEN",
    // The one terminal state: the contract has been terminated on any ground,
    // expiry of its term included.
    Terminated: "TERMINATED",
    // Soft-deleted: a draft its author abandoned. Never shown, never editable,
    // and purged for good by a background job once `deletedAt` is old enough.
    Deleted: "DELETED",
} as const;

export type ConcessionStatus =
    (typeof ConcessionStatus)[keyof typeof ConcessionStatus];

// The statuses a concession holds once its award notice has been published to
// the registry. Draft and PendingPublication precede publication, so their data
// must never be exposed to the public.
export const publishedConcessionStatuses: ReadonlySet<ConcessionStatus> =
    new Set([ConcessionStatus.Open, ConcessionStatus.Terminated]);

export function isValidConcessionStatus(
    value: string,
): value is ConcessionStatus {
    return Object.values(ConcessionStatus).includes(value as ConcessionStatus);
}

export function isPublishedConcessionStatus(status: ConcessionStatus): boolean {
    return publishedConcessionStatuses.has(status);
}
