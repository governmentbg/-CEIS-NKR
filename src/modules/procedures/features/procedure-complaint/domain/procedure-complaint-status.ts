export const ProcedureComplaintStatus = {
    Draft: "DRAFT",
    Filled: "FILLED",
    Published: "PUBLISHED",
} as const;

export type ProcedureComplaintStatus =
    (typeof ProcedureComplaintStatus)[keyof typeof ProcedureComplaintStatus];

// The statuses of a complaint whose data entry is unfinished. Several
// complaints of one procedure may be live at the same time.
export const liveProcedureComplaintStatuses: readonly ProcedureComplaintStatus[] =
    [ProcedureComplaintStatus.Draft, ProcedureComplaintStatus.Filled];

// Publishing the complaint is the act that makes its PDF and its decisions
// public, so the status is the visibility flag, the way a signed decision's
// status is.
export const publicProcedureComplaintStatuses: readonly ProcedureComplaintStatus[] =
    [ProcedureComplaintStatus.Published];

export function isLiveProcedureComplaintStatus(
    status: ProcedureComplaintStatus,
): boolean {
    return liveProcedureComplaintStatuses.includes(status);
}

export function isPublicProcedureComplaintStatus(
    status: ProcedureComplaintStatus,
): boolean {
    return publicProcedureComplaintStatuses.includes(status);
}
