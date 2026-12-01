import {
    isLiveProcedureStatus,
    isPublishedProcedureStatus,
    type ProcedureStatus,
} from "./procedure-status";

export interface ProcedureLifecycleActionInput {
    readonly status: ProcedureStatus;
    readonly isAmendment: boolean;
    readonly isAwaitingEnrichment: boolean;
}

// Whether a person can change the procedure's status right now. A live
// procedure always can: an open one can be suspended and a suspended one
// resumed, besides being completed or terminated on a signed decision. The
// management page and its menu marker both read this, so they cannot disagree.
export function isProcedureLifecycleActionExecutable({
    status,
    isAmendment,
    isAwaitingEnrichment,
}: ProcedureLifecycleActionInput): boolean {
    return (
        !isAmendment && !isAwaitingEnrichment && isLiveProcedureStatus(status)
    );
}

export type ProcedureManagementEntry = "publication" | "management";

// Which of the two management entries a procedure has: "Валидиране и публикуване" until the
// notice is published, "Процедура" from then on. An amendment only ever exists
// before publication, so it always resolves to the publishing page.
export function resolveProcedureManagementEntry({
    status,
    isAmendment,
}: {
    readonly status: ProcedureStatus;
    readonly isAmendment: boolean;
}): ProcedureManagementEntry {
    return !isAmendment && isPublishedProcedureStatus(status)
        ? "management"
        : "publication";
}
