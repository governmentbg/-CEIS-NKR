"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "@/components/ui/pagination";

export type NkrPaginationProps = {
    /** Current page (1-based). */
    readonly page: number;
    /** Total number of pages. */
    readonly totalPages: number;
    /**
     * Current query parameters, preserved when building page links so other
     * filters/sorts survive navigation. Pass the page's `searchParams`.
     */
    readonly searchParams?: Readonly<Record<string, string | undefined>>;
    /** Query parameter that carries the page number. Defaults to "page". */
    readonly pageParam?: string;
};

// Builds a query string from current params with the given overrides applied
// (undefined removes a param), so other filters/pagination survive. Shared with
// NkrTable's sortable headers, which preserve the same query parameters.
export function buildSearch(
    searchParams: Readonly<Record<string, string | undefined>> | undefined,
    overrides: Record<string, string | undefined>,
): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams ?? {})) {
        if (value !== undefined) {
            params.set(key, value);
        }
    }
    for (const [key, value] of Object.entries(overrides)) {
        if (value === undefined) {
            params.delete(key);
        } else {
            params.set(key, value);
        }
    }
    const query = params.toString();
    return query ? `?${query}` : "?";
}

// The two gap markers are distinct so each can serve as a stable React key
// (there is at most one leading and one trailing gap).
type PageItem = number | "ellipsis-start" | "ellipsis-end";

/**
 * Builds the sequence of page links to show: the first and last page, a window
 * of pages around the current page, and ellipsis markers for the gaps.
 */
function getPageItems(
    page: number,
    totalPages: number,
): ReadonlyArray<PageItem> {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const items: PageItem[] = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);

    // Show the lone hidden page number instead of an ellipsis when the gap is
    // exactly one page (e.g. only page 2 sits between 1 and `start`); an
    // ellipsis hiding a single page wastes a click target.
    if (start === 3) {
        items.push(2);
    } else if (start > 3) {
        items.push("ellipsis-start");
    }
    for (let pageNumber = start; pageNumber <= end; pageNumber++) {
        items.push(pageNumber);
    }
    if (end === totalPages - 2) {
        items.push(totalPages - 1);
    } else if (end < totalPages - 2) {
        items.push("ellipsis-end");
    }

    items.push(totalPages);
    return items;
}

/**
 * Page-number/prev/next pagination controls, built from a repository result's
 * `page`/`totalPages`. Shared by NkrTable and any other paginated list (e.g. a
 * plain row-list) that doesn't use the full table chrome.
 */
export function NkrPagination({
    page,
    totalPages,
    searchParams,
    pageParam = "page",
}: NkrPaginationProps) {
    const t = useTranslator();

    if (totalPages <= 1) {
        return null;
    }

    const isFirstPage = page <= 1;
    const isLastPage = page >= totalPages;

    // Build a page link, preserving any other current query parameters. The
    // page param is omitted on page 1 so the first page has one canonical URL
    // (matching SortableHeader/listQueryToSearchParams), instead of `?page=1`.
    const buildHref = (targetPage: number) =>
        buildSearch(searchParams, {
            [pageParam]: targetPage <= 1 ? undefined : String(targetPage),
        });

    return (
        <Pagination
            aria-label={t(str.core.workspaces.pager.label)}
            className="justify-center"
        >
            <PaginationContent>
                <PaginationItem>
                    <PaginationPrevious
                        size="sm"
                        text={t(str.core.workspaces.pager.previous)}
                        href={isFirstPage ? undefined : buildHref(page - 1)}
                        aria-disabled={isFirstPage}
                        className={
                            isFirstPage
                                ? "pointer-events-none opacity-50"
                                : undefined
                        }
                    />
                </PaginationItem>
                {getPageItems(page, totalPages).map((item) =>
                    typeof item === "string" ? (
                        <PaginationItem key={item}>
                            <PaginationEllipsis
                                text={t(str.core.workspaces.pager.morePages)}
                            />
                        </PaginationItem>
                    ) : (
                        <PaginationItem key={item}>
                            <PaginationLink
                                size="icon-sm"
                                // The current page links nowhere: clicking it
                                // would re-navigate to the page already shown.
                                href={
                                    item === page ? undefined : buildHref(item)
                                }
                                isActive={item === page}
                                className={
                                    item === page
                                        ? "border-blue-500 bg-blue-500 font-semibold text-white hover:bg-blue-400"
                                        : undefined
                                }
                            >
                                {item}
                            </PaginationLink>
                        </PaginationItem>
                    ),
                )}
                <PaginationItem>
                    <PaginationNext
                        size="sm"
                        text={t(str.core.workspaces.pager.next)}
                        href={isLastPage ? undefined : buildHref(page + 1)}
                        aria-disabled={isLastPage}
                        className={
                            isLastPage
                                ? "pointer-events-none opacity-50"
                                : undefined
                        }
                    />
                </PaginationItem>
            </PaginationContent>
        </Pagination>
    );
}
