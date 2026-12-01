"use client";

import {
    IconArrowDown,
    IconArrowsSort,
    IconArrowUp,
} from "@tabler/icons-react";
import Link from "next/link";
import type * as React from "react";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { SortDirection } from "@/building-blocks/domain/pagination";
import {
    buildSearch,
    NkrPagination,
    type NkrPaginationProps,
} from "@/components/common/nkr-pagination";
import { cn } from "@/components/lib/utils";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

type NkrTableHeader = {
    /** Stable identifier for this column, used as the header cell's React key. */
    readonly key: string;
    /** Localization keyword for the header label. Omit for label-less columns (e.g. actions). */
    readonly keyword?: Keyword;
    /** Column width as a percentage of the table (e.g. 26 -> "26%"). */
    readonly width?: number;
    /**
     * Fixed column width as a Tailwind class (e.g. "w-12"). Use for small
     * utility columns (actions, icons, checkboxes) that don't need a
     * percentage share. Takes precedence over `width`.
     */
    readonly widthClassName?: string;
    /** Horizontal alignment for this column's header cell. */
    readonly align?: "left" | "center" | "right";
    /** Extra classes for this header cell. */
    readonly className?: string;
    /**
     * When true, the header becomes a sort toggle. Requires the `sorting` prop
     * on NkrTable. The column's `key` is used as the sort value in the URL.
     */
    readonly sortable?: boolean;
};

type NkrTableSorting = {
    /** Currently sorted column key, if any. */
    readonly sort?: string;
    /** Current sort direction. */
    readonly dir?: SortDirection;
    /**
     * Current query parameters, preserved when building sort links so other
     * filters/pagination survive. Pass the page's `searchParams`.
     */
    readonly searchParams?: Readonly<Record<string, string | undefined>>;
    /** Query parameter that carries the sorted column. Defaults to "sort". */
    readonly sortParam?: string;
    /** Query parameter that carries the direction. Defaults to "dir". */
    readonly dirParam?: string;
    /** Page parameter reset when the sort changes (re-sorting resets to page 1). Defaults to "page". */
    readonly pageParam?: string;
};

type NkrTableProps = {
    /** Column headers. Defines the header row and per-column widths. */
    readonly headers: ReadonlyArray<NkrTableHeader>;
    /** Body rows, composed with NkrTableRow / NkrTableCell. */
    readonly children: React.ReactNode;
    /** Optional page navigation rendered below the table. */
    readonly pagination?: NkrPaginationProps;
    /** Optional sort state + URL config; enables `sortable` headers. */
    readonly sorting?: NkrTableSorting;
    readonly className?: string;
};

const alignClassName: Record<NonNullable<NkrTableHeader["align"]>, string> = {
    left: "text-left",
    center: "text-center",
    right: "text-right",
};

const sortIconByDirection: Record<SortDirection, typeof IconArrowUp> = {
    asc: IconArrowUp,
    desc: IconArrowDown,
};

const ariaSortByDirection: Record<SortDirection, "ascending" | "descending"> = {
    asc: "ascending",
    desc: "descending",
};

function getNextSort(
    key: string,
    direction: SortDirection | undefined,
): { sort?: string; dir?: SortDirection } {
    if (direction === "asc") {
        return { sort: key, dir: "desc" };
    }
    if (direction === "desc") {
        return { sort: undefined, dir: undefined };
    }
    return { sort: key, dir: "asc" };
}

// Each 1% of declared width floors the column at this many pixels. The sum of
// these floors becomes the table's min-width, so the table stops shrinking on
// narrow viewports and its container scrolls horizontally instead.
const MIN_WIDTH_PX_PER_PERCENT = 5;

function getColStyle(header: NkrTableHeader): React.CSSProperties | undefined {
    // A fixed Tailwind width class fully controls this column's sizing.
    if (header.widthClassName !== undefined) {
        return undefined;
    }
    if (header.width === undefined) {
        return undefined;
    }
    return { width: `${header.width}%` };
}

// Sum each percentage column's pixel floor. (`<col min-width>` is ignored under
// table-fixed, so the floor must live on the table element instead.)
function getTableMinWidth(headers: ReadonlyArray<NkrTableHeader>): number {
    return headers.reduce(
        (total, header) =>
            header.width !== undefined
                ? total + header.width * MIN_WIDTH_PX_PER_PERCENT
                : total,
        0,
    );
}

function SortableHeader({
    header,
    sorting,
    children,
}: {
    readonly header: NkrTableHeader;
    readonly sorting: NkrTableSorting;
    readonly children: React.ReactNode;
}) {
    const sortParam = sorting.sortParam ?? "sort";
    const dirParam = sorting.dirParam ?? "dir";
    const pageParam = sorting.pageParam ?? "page";
    const isActive = sorting.sort === header.key;
    const direction = isActive ? sorting.dir : undefined;

    // 3-state cycle: unsorted -> asc -> desc -> unsorted.
    const next = getNextSort(header.key, direction);

    const href = buildSearch(sorting.searchParams, {
        [sortParam]: next.sort,
        [dirParam]: next.dir,
        // Re-sorting reorders the whole list, so the current page offset is
        // meaningless; reset to page 1 (same rationale as a new search).
        [pageParam]: undefined,
    });

    const Icon = direction ? sortIconByDirection[direction] : IconArrowsSort;

    return (
        <Link
            href={href}
            className={cn(
                // Absolutely fill the header cell so the entire cell is the
                // click target, regardless of how tall the wrapped label makes
                // it. (The sortable <th> is `relative` and drops its padding.)
                "group/sort absolute leading-4 inset-0 flex cursor-pointer items-center gap-1 px-2 transition-colors outline-none",
                "hover:bg-blue-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-900",
                header.align === "right" && "justify-end",
                header.align === "center" && "justify-center",
                isActive
                    ? "bg-blue-100 font-semibold text-blue-900"
                    : "text-foreground hover:text-blue-900",
            )}
        >
            {children}
            <Icon
                className={cn(
                    "size-3.5 shrink-0 transition-colors",
                    isActive
                        ? "text-blue-900"
                        : "text-muted-foreground group-hover/sort:text-blue-900",
                )}
            />
        </Link>
    );
}

// Mirrors the sortable anchor's content (label + icon gap) in normal flow but
// invisible, so the <th> keeps sizing to the wrapped label even though the real
// clickable anchor is absolutely positioned to fill the cell.
function SortableHeaderSpacer({
    children,
}: {
    readonly children: React.ReactNode;
}) {
    return (
        <span className="invisible inline-flex items-center gap-1 px-2">
            {children}
            <span className="size-3.5 shrink-0" />
        </span>
    );
}

function NkrTable({
    headers,
    children,
    pagination,
    sorting,
    className,
}: NkrTableProps) {
    const t = useTranslator();

    const hasExplicitWidths = headers.some(
        (header) =>
            header.width !== undefined || header.widthClassName !== undefined,
    );

    const tableMinWidth = getTableMinWidth(headers);

    return (
        <div className="grid gap-4">
            {/* The border + radius live on a wrapper that clips its content, so
                the rounded corners aren't painted over by the table's square edge
                cells. (border-radius on a <table> itself is ignored by the cells.)
                The primitive's inner container handles horizontal scroll when the
                table's min-width exceeds the available space. */}
            <div className="overflow-hidden rounded-lg border border-blacks-200">
                <Table
                    // Fixed layout makes the browser honor the <col> widths exactly
                    // instead of sizing columns to their content. Cells then wrap
                    // (overriding the primitive's nowrap) so long values stay within
                    // their column instead of overflowing it. The min-width floors
                    // the table so columns don't get crushed on narrow viewports.
                    style={
                        tableMinWidth > 0
                            ? { minWidth: `${tableMinWidth}px` }
                            : undefined
                    }
                    className={cn(
                        hasExplicitWidths &&
                            "table-fixed [&_td]:whitespace-normal [&_td]:wrap-break-word [&_th]:whitespace-normal",
                        className,
                    )}
                >
                    {hasExplicitWidths && (
                        <colgroup>
                            {headers.map((header) => (
                                <col
                                    key={header.key}
                                    className={header.widthClassName}
                                    style={getColStyle(header)}
                                />
                            ))}
                        </colgroup>
                    )}
                    <TableHeader>
                        <TableRow>
                            {headers.map((header) => {
                                const label = header.keyword
                                    ? t(header.keyword)
                                    : null;
                                const isSortable =
                                    header.sortable && sorting !== undefined;
                                const isSorted =
                                    isSortable && sorting?.sort === header.key;

                                return (
                                    <TableHead
                                        key={header.key}
                                        aria-sort={
                                            isSorted && sorting?.dir
                                                ? ariaSortByDirection[
                                                      sorting.dir
                                                  ]
                                                : undefined
                                        }
                                        className={cn(
                                            header.align &&
                                                alignClassName[header.align],
                                            // Sortable cells are the positioning
                                            // context for the fill-cell anchor and
                                            // delegate padding to it.
                                            isSortable && "relative p-0",
                                            header.className,
                                        )}
                                    >
                                        {isSortable && sorting ? (
                                            <>
                                                <SortableHeaderSpacer>
                                                    {label}
                                                </SortableHeaderSpacer>
                                                <SortableHeader
                                                    header={header}
                                                    sorting={sorting}
                                                >
                                                    {label}
                                                </SortableHeader>
                                            </>
                                        ) : (
                                            label
                                        )}
                                    </TableHead>
                                );
                            })}
                        </TableRow>
                    </TableHeader>
                    <TableBody>{children}</TableBody>
                </Table>
            </div>
            {pagination && <NkrPagination {...pagination} />}
        </div>
    );
}

type NkrTableEmptyProps = {
    /** Localization keyword for the empty-state message. */
    readonly keyword: Keyword;
    /** Number of columns to span. */
    readonly colSpan: number;
};

/** A full-width row that shows a centered empty-state message. */
function NkrTableEmpty({ keyword, colSpan }: NkrTableEmptyProps) {
    const t = useTranslator();

    return (
        <TableRow className="hover:bg-transparent">
            <TableCell
                className="py-8 text-center text-slate-500"
                colSpan={colSpan}
            >
                {t(keyword)}
            </TableCell>
        </TableRow>
    );
}

// Re-export the body primitives under the Nkr* namespace so consumers compose
// rows with a single import and custom cell content (images, badges, actions).
export {
    TableCell as NkrTableCell,
    TableRow as NkrTableRow,
} from "@/components/ui/table";
// Re-export the search box and column filter alongside the table so a
// paginated/searchable/filterable table is composed from a single import.
export {
    NkrTableFilter,
    type NkrTableFilterOption,
    type NkrTableFilterProps,
    type NkrTableFilterSection,
} from "./nkr-table-filter";
export { NkrTableSearch, type NkrTableSearchProps } from "./nkr-table-search";
export type {
    NkrTableEmptyProps,
    NkrTableHeader,
    NkrTableProps,
    NkrTableSorting,
};
export { NkrTable, NkrTableEmpty };
