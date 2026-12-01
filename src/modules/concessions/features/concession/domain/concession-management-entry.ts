import {
    type ConcessionStatus,
    isPublishedConcessionStatus,
} from "./concession-status";

export type ConcessionManagementEntry = "publication" | "management";

// Which of the two management entries a concession has: "Валидиране и публикуване" until the
// concession opens, "Концесия" from then on. An amendment only ever exists
// before publication, so it always resolves to the publishing page.
export function resolveConcessionManagementEntry({
    status,
    isAmendment,
}: {
    readonly status: ConcessionStatus;
    readonly isAmendment: boolean;
}): ConcessionManagementEntry {
    return !isAmendment && isPublishedConcessionStatus(status)
        ? "management"
        : "publication";
}
