import { z } from "zod";

import {
    defaultPageSize,
    type ListQueryParams,
    minSearchLength,
    sortDirection,
} from "../../domain/pagination";
import { StringType } from "../../domain/string-type";

type ParseListQueryParamsOptions<TSortBy extends string> = {
    /** Single-valued URL parameters (see `toSingleValueSearchParams`). */
    readonly searchParams: Readonly<Record<string, string | undefined>>;
    /** Allowed sort columns; any other `sort` value is dropped. */
    readonly sortableColumns: ReadonlyArray<TSortBy>;
    /** Rows per page, and the fallback when the URL carries no valid size. Defaults to `defaultPageSize`. */
    readonly pageSize?: number;
    /**
     * Page sizes a user may pick from the URL. Omit to keep `pageSize` fixed;
     * any size outside this whitelist falls back to `pageSize`, so a hand-edited
     * URL can't request an unbounded page.
     */
    readonly allowedPageSizes?: readonly number[];
    /** Override the URL parameter names if they differ from the defaults. */
    readonly pageParam?: string;
    readonly pageSizeParam?: string;
    readonly sortParam?: string;
    readonly dirParam?: string;
    readonly searchParam?: string;
};

/**
 * Turns raw, untrusted URL parameters into a safe {@link ListQueryParams}.
 *
 * Unlike Server Action validation, malformed list-query input must not fail the
 * request — it silently coerces to sane defaults (`.catch`), because pagination
 * and sort state come from a shareable URL that any client can hand-edit:
 * - `page`: coerced integer, forced to >= 1; garbage/NaN/decimals -> 1.
 *   NOT clamped to a maximum (the total page count is unknown here); clamp the
 *   result against `totalPages` after the repository reports it if needed.
 * - `pageSize`: kept only when it matches the `allowedPageSizes` whitelist;
 *   otherwise the caller's fixed `pageSize`.
 * - `sortBy`: kept only when it matches the `sortableColumns` whitelist.
 * - `order`: `"desc"` only for the exact string "desc"; otherwise `"asc"`.
 * - `search`: trimmed, truncated to `StringType.MediumText`, and omitted when
 *   shorter than `minSearchLength`.
 *
 * SQL injection is not a concern (Prisma parameterizes values); this guards
 * against malformed pagination/sort input and resource abuse via the length cap.
 */
export function parseListQueryParams<TSortBy extends string>({
    searchParams,
    sortableColumns,
    pageSize = defaultPageSize,
    allowedPageSizes,
    pageParam = "page",
    pageSizeParam = "size",
    sortParam = "sort",
    dirParam = "dir",
    searchParam = "search",
}: ParseListQueryParamsOptions<TSortBy>): ListQueryParams<TSortBy> {
    const pageSchema = z.coerce.number().int().min(1).catch(1);

    const pageSizeSchema = z.coerce
        .number()
        .int()
        .refine((value) => allowedPageSizes?.includes(value) ?? false)
        .catch(pageSize);

    const orderSchema = z
        .enum([sortDirection.asc, sortDirection.desc])
        .catch(sortDirection.asc);

    const sortBySchema = z
        .string()
        .refine((value): value is TSortBy =>
            sortableColumns.includes(value as TSortBy),
        )
        .optional()
        .catch(undefined);

    const searchSchema = z
        .string()
        .trim()
        // Truncate rather than reject an over-long term, so a long paste still
        // searches its leading characters instead of silently doing nothing.
        .transform((value) => value.slice(0, StringType.Text50))
        // Ignore terms below the minimum (and empties) so a single stray
        // character doesn't filter the list.
        .refine((value) => value.length >= minSearchLength)
        .optional()
        .catch(undefined);

    return {
        page: pageSchema.parse(searchParams[pageParam]),
        pageSize: pageSizeSchema.parse(searchParams[pageSizeParam]),
        sortBy: sortBySchema.parse(searchParams[sortParam]),
        order: orderSchema.parse(searchParams[dirParam]),
        search: searchSchema.parse(searchParams[searchParam]),
    };
}
