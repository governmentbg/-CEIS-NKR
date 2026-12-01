import type { PublicationFormSection } from "./publication-form-schema";

// How many rows of a repeatable section exist, from its stored count. The editor
// and the server must agree on this before they can agree on which answers exist
// and therefore which are missing, so both read it here rather than each
// applying the rule: a system-owned section shows precisely its bound rows —
// including none — while every other repeatable shows at least one row and never
// fewer than the rows the app owns.
export function materializedInstanceCount(
    section: Pick<PublicationFormSection, "readOnly" | "structuralInstances">,
    storedCount: number,
): number {
    return section.readOnly === true
        ? storedCount
        : Math.max(1, section.structuralInstances ?? 0, storedCount);
}
