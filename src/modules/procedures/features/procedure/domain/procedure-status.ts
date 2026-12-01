export const ProcedureStatus = {
    Draft: "DRAFT",
    PendingPublication: "PENDING_PUBLICATION",
    Open: "OPEN",
    Suspended: "SUSPENDED",
    Completed: "COMPLETED",
    Terminated: "TERMINATED",
    // Soft-deleted: a draft its author abandoned. Never shown, never editable,
    // and purged for good by a background job once `deletedAt` is old enough.
    Deleted: "DELETED",
} as const;

export type ProcedureStatus =
    (typeof ProcedureStatus)[keyof typeof ProcedureStatus];

// The statuses a procedure holds once its concession notice has been published
// to the registry. Draft and PendingPublication precede publication, so their
// data must never be exposed to the public.
export const publishedProcedureStatuses: ReadonlySet<ProcedureStatus> = new Set(
    [
        ProcedureStatus.Open,
        ProcedureStatus.Suspended,
        ProcedureStatus.Completed,
        ProcedureStatus.Terminated,
    ],
);

// The two terminal statuses: a procedure that has ended one way or the other
// and will never move again. Everything else — a draft or pending repeat as
// much as a live procedure — still counts as running.
export const endedProcedureStatuses: ReadonlySet<ProcedureStatus> = new Set([
    ProcedureStatus.Completed,
    ProcedureStatus.Terminated,
]);

// A procedure that is published and has not ended yet, suspended or not: the
// statuses a termination decision can end, an amendment can change and a
// complaint can be lodged against.
export const liveProcedureStatuses: ReadonlySet<ProcedureStatus> = new Set([
    ProcedureStatus.Open,
    ProcedureStatus.Suspended,
]);

export function isValidProcedureStatus(
    value: string,
): value is ProcedureStatus {
    return Object.values(ProcedureStatus).includes(value as ProcedureStatus);
}

export function isPublishedProcedureStatus(status: ProcedureStatus): boolean {
    return publishedProcedureStatuses.has(status);
}

export function isEndedProcedureStatus(status: ProcedureStatus): boolean {
    return endedProcedureStatuses.has(status);
}

export function isLiveProcedureStatus(status: ProcedureStatus): boolean {
    return liveProcedureStatuses.has(status);
}

// Kept here rather than only on the entity so the read side gates the same
// affordance on the same rule.
export function isAmendableProcedureStatus(status: ProcedureStatus): boolean {
    return isLiveProcedureStatus(status);
}

export function isAwaitingProcedureEnrichment({
    status,
    isMigrated,
    basicDataEnrichedAt,
}: {
    readonly status: ProcedureStatus;
    readonly isMigrated: boolean;
    readonly basicDataEnrichedAt: Date | null;
}): boolean {
    return (
        isMigrated &&
        basicDataEnrichedAt === null &&
        isLiveProcedureStatus(status)
    );
}
