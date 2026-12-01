/** Field the free-text term is matched against. Only one scope applies at a time. */
export const applicationLogSearchScope = {
    user: "user",
    context: "context",
    ipAddress: "ipAddress",
} as const;

export type ApplicationLogSearchScope =
    (typeof applicationLogSearchScope)[keyof typeof applicationLogSearchScope];

export const defaultApplicationLogSearchScope = applicationLogSearchScope.user;

export function isApplicationLogSearchScope(
    value: string | undefined,
): value is ApplicationLogSearchScope {
    return Object.values(applicationLogSearchScope).includes(
        value as ApplicationLogSearchScope,
    );
}

// Module and action are intentionally absent: they would sort by the database
// enum's ordinal rather than by the localized label the column displays.
/** Columns the log can be sorted by (validated against URL input). */
export type ApplicationLogSortColumn =
    | "name"
    | "email"
    | "createdAt"
    | "ipAddress";

export const applicationLogSortableColumns = [
    "name",
    "email",
    "createdAt",
    "ipAddress",
] as const satisfies readonly ApplicationLogSortColumn[];

/** URL parameters the log screen reads, shared by the page and the export route. */
export const applicationLogSearchParamNames = {
    page: "page",
    pageSize: "size",
    sort: "sort",
    direction: "dir",
    search: "search",
    scope: "scope",
    module: "module",
    action: "action",
    from: "from",
    to: "to",
} as const;

export const applicationLogPageSizes = [15, 30, 50, 100] as const;

export const defaultApplicationLogPageSize = applicationLogPageSizes[0];

/**
 * Upper bound on the rows a single export may produce. The export re-runs the
 * screen's query without pagination, so an unfiltered log would otherwise grow
 * into an unbounded query and an unbounded response.
 */
export const applicationLogExportRowLimit = 10_000;
