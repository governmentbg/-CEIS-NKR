export type SortDirection = "asc" | "desc";

export const sortDirection = {
    asc: "asc",
    desc: "desc",
} as const;

/** Generic page of results returned by a paginated read repository. */
export interface PaginatedResult<TItem> {
    readonly items: readonly TItem[];
    /** Total matching rows across all pages, after any search filtering. */
    readonly total: number;
    /** Current page, 1-based. */
    readonly page: number;
    /** Rows per page. */
    readonly pageSize: number;
    /** Total pages = max(1, ceil(total / pageSize)). */
    readonly totalPages: number;
}

/**
 * Normalized, repository-facing list query. `sortBy` is a repository-validated
 * column key (the repository enforces the whitelist), not a raw URL value, and
 * `search` is an already-trimmed free-text term.
 */
export interface ListQueryParams<TSortBy extends string = string> {
    readonly page: number;
    readonly pageSize: number;
    readonly sortBy?: TSortBy;
    readonly order: SortDirection;
    readonly search?: string;
}

/** Maps each sortable column key to the ORM order fragment it produces. */
export type OrderByMap<TSortBy extends string, TOrderBy> = Record<
    TSortBy,
    (order: SortDirection) => TOrderBy
>;

/**
 * Resolves the validated `sortBy`/`order` of a list query into the ORM order
 * fragment, falling back to `defaultOrderBy` when no column is selected. The
 * column→fragment `map` and the fallback are repository-specific (they name the
 * model's columns); this only centralizes the lookup-or-default rule so every
 * repository handles "no sort selected" identically. The ORM type flows through
 * the generics, so this stays free of any ORM import.
 */
export function resolveOrderBy<TSortBy extends string, TOrderBy>(
    map: OrderByMap<TSortBy, TOrderBy>,
    defaultOrderBy: TOrderBy,
    sortBy: TSortBy | undefined,
    order: SortDirection,
): TOrderBy {
    return sortBy ? map[sortBy](order) : defaultOrderBy;
}

/** Default page size for now; later replaced by a user-adjustable value. */
export const defaultPageSize = 10;

/** Repository-facing page math derived from a total row count and a requested page. */
export interface PageBounds {
    /** Total pages = max(1, ceil(total / pageSize)). Always at least 1. */
    readonly totalPages: number;
    /** Requested page clamped into `[1, totalPages]`. */
    readonly currentPage: number;
    /** Rows to skip for the current page (Prisma `skip`). */
    readonly skip: number;
    /** Rows to take per page (Prisma `take`); equals `pageSize`. */
    readonly take: number;
}

/**
 * Derives the page bounds a paginated repository needs from the total matching
 * row count and the requested page. Centralizes the clamp so every repository
 * computes `totalPages`, the clamped page, and the `skip`/`take` offsets the
 * same way. The clamp must run server-side (it drives the database `skip`); a
 * requested page past the end collapses onto the last page rather than querying
 * an empty offset.
 */
export function paginate(
    total: number,
    page: number,
    pageSize: number,
): PageBounds {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    // Lower bound of 1 keeps `skip` non-negative even if a caller passes a
    // page <= 0; callers normally validate `page >= 1` upstream, but the clamp
    // must hold independently since it drives the database `skip`.
    const currentPage = Math.min(Math.max(1, page), totalPages);
    return {
        totalPages,
        currentPage,
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
    };
}

/** Data-access callbacks a paginated read repository supplies to {@link runPaginatedQuery}. */
export interface PaginatedQuerySource<TItem> {
    /** Counts all rows matching the current filter (no pagination applied). */
    countMatching(): Promise<number>;
    /**
     * Fetches one page of already-shaped view models. `skip`/`take` come from
     * the clamped page bounds, so the fetch never queries a past-the-end offset.
     */
    fetchPage(skip: number, take: number): Promise<readonly TItem[]>;
}

/**
 * Runs the count → clamp → fetch → assemble flow shared by every paginated read
 * repository, leaving each repository responsible only for its own filtering,
 * ordering, selection, and view-model shaping (inside the callbacks). The count
 * runs first because the page must be clamped against the real total before the
 * page fetch can compute a valid `skip`, so the two queries are intentionally
 * sequential rather than parallel.
 */
export async function runPaginatedQuery<TItem>(
    query: Pick<ListQueryParams, "page" | "pageSize">,
    source: PaginatedQuerySource<TItem>,
): Promise<PaginatedResult<TItem>> {
    const total = await source.countMatching();
    const { totalPages, currentPage, skip, take } = paginate(
        total,
        query.page,
        query.pageSize,
    );
    const items = await source.fetchPage(skip, take);

    return {
        items,
        total,
        page: currentPage,
        pageSize: query.pageSize,
        totalPages,
    };
}

/**
 * Shortest search term that triggers filtering. Below this the term is ignored
 * (treated as no search), so a single stray character doesn't filter the list.
 */
export const minSearchLength = 2;

/**
 * Collapses Next.js `searchParams` (where repeated keys arrive as arrays) into a
 * flat string record, keeping the first value of any repeated key. Pagination,
 * sorting, and search each expect a single scalar per key.
 */
export function toSingleValueSearchParams(
    searchParams: Readonly<Record<string, string | string[] | undefined>>,
): Record<string, string | undefined> {
    const normalized: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(searchParams)) {
        normalized[key] = Array.isArray(value) ? value[0] : value;
    }
    return normalized;
}

/** URL parameter names the list query maps to; override to match a table's URL. */
export interface ListQueryParamNames {
    readonly pageParam?: string;
    readonly sortParam?: string;
    readonly dirParam?: string;
    readonly searchParam?: string;
}

/**
 * Rebuilds the canonical URL parameters a table's links should start from, using
 * only the validated {@link ListQueryParams} and the repository-clamped page —
 * never the raw URL. The raw URL can carry values the repository ignored (a page
 * past the end, a below-`minSearchLength` term, a non-whitelisted `sort`); those
 * must not leak into the sort/prev/next links the table builds, or the URL would
 * advertise filter state the query never applied. Each parameter is omitted at
 * its default (page 1, no sort, no search) to keep the canonical URL clean.
 */
export function listQueryToSearchParams<TSortBy extends string>(
    query: ListQueryParams<TSortBy>,
    clampedPage: number,
    {
        pageParam = "page",
        sortParam = "sort",
        dirParam = "dir",
        searchParam = "search",
    }: ListQueryParamNames = {},
): Record<string, string | undefined> {
    const params: Record<string, string | undefined> = {};
    if (clampedPage > 1) {
        params[pageParam] = String(clampedPage);
    }
    if (query.sortBy) {
        params[sortParam] = query.sortBy;
        params[dirParam] = query.order;
    }
    if (query.search) {
        params[searchParam] = query.search;
    }
    return params;
}

/** URL parameters a table's pagination/sort links are built from. */
type ListLinkSearchParams = Readonly<Record<string, string | undefined>>;

/**
 * The `pagination` and `sorting` link state a paginated table needs, derived
 * from a repository result and its validated query. Kept structural (no UI
 * import) so it can be assembled server-side; the table component's
 * `pagination`/`sorting` props accept this shape.
 */
export interface ListTableLinkProps<TSortBy extends string = string> {
    readonly pagination: {
        readonly page: number;
        readonly totalPages: number;
        readonly searchParams: ListLinkSearchParams;
    };
    readonly sorting: {
        readonly sort?: TSortBy;
        readonly dir: SortDirection;
        readonly searchParams: ListLinkSearchParams;
    };
}

/**
 * Derives the `pagination` and `sorting` link props a paginated table needs from
 * a repository result and its validated query, so every table wires the two
 * blocks identically. Links are built from the validated query and the
 * repository-clamped page (never the raw URL), so a stale page, below-min
 * search, or non-whitelisted sort can't leak into the table's links.
 */
export function buildListTableProps<TSortBy extends string>(
    query: ListQueryParams<TSortBy>,
    result: Pick<PaginatedResult<unknown>, "page" | "totalPages">,
    paramNames?: ListQueryParamNames,
): ListTableLinkProps<TSortBy> {
    const searchParams = listQueryToSearchParams(
        query,
        result.page,
        paramNames,
    );
    return {
        pagination: {
            page: result.page,
            totalPages: result.totalPages,
            searchParams,
        },
        sorting: {
            sort: query.sortBy,
            dir: query.order,
            searchParams,
        },
    };
}
