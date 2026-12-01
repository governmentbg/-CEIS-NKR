type NamePart = string | null | undefined;

/**
 * Joins a person's name parts into a single display string, dropping any that
 * are missing or blank. Returns an empty string when no part is present; the
 * caller supplies its own empty-cell placeholder (e.g. `|| "-"`) so the
 * placeholder convention stays in the view, matching `formatDate`.
 */
export function formatPersonName(...parts: readonly NamePart[]): string {
    return parts
        .map((part) => part?.trim())
        .filter((part): part is string => Boolean(part))
        .join(" ");
}
