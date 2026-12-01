export const ConcessionSubcontractingContractStatus = {
    PendingEffective: "PENDING_EFFECTIVE",
    Active: "ACTIVE",
    ActivePendingTermination: "ACTIVE_PENDING_TERMINATION",
    Fulfilled: "FULFILLED",
    Expired: "EXPIRED",
    Terminated: "TERMINATED",
} as const;

export type ConcessionSubcontractingContractStatus =
    (typeof ConcessionSubcontractingContractStatus)[keyof typeof ConcessionSubcontractingContractStatus];

export function isValidConcessionSubcontractingContractStatus(
    value: string,
): value is ConcessionSubcontractingContractStatus {
    return Object.values(ConcessionSubcontractingContractStatus).includes(
        value as ConcessionSubcontractingContractStatus,
    );
}

export function isActiveConcessionSubcontractingContractStatus(
    status: ConcessionSubcontractingContractStatus,
): boolean {
    return (
        status === ConcessionSubcontractingContractStatus.Active ||
        status ===
            ConcessionSubcontractingContractStatus.ActivePendingTermination
    );
}
