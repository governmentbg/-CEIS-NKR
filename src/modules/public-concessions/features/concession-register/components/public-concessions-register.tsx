import {
    getRequestLocale,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import {
    buildListTableProps,
    type PaginatedResult,
} from "@/building-blocks/domain/pagination";
import { NkrPagination } from "@/components/common/nkr-pagination";
import { publicConcessionRegisterReadOnlyRepository } from "../infrastructure/public-concession-register-read-only-repository";
import { PublicConcessionCard } from "./public-concession-card";
import {
    isReversedDayRange,
    parsePublicConcessionFilters,
    publicConcessionFiltersToSearchParams,
    publicConcessionPageSize,
    publicConcessionSearchParam,
    publicConcessionSortableColumns,
} from "./public-concession-register-filters";
import { PublicConcessionsAppliedFilters } from "./public-concessions-applied-filters";
import { PublicConcessionsExportMenu } from "./public-concessions-export-menu";
import { PublicConcessionsFilterDialog } from "./public-concessions-filter-dialog";
import { toFilterFormState } from "./public-concessions-filter-form-state";

// Built from the validated criteria and sort, never the raw URL, so a
// non-whitelisted or below-minimum value the query ignored cannot leak into
// the export it produces.
function toExportHref(
    format: "xlsx" | "csv",
    exportSearchParams: Readonly<Record<string, string | undefined>>,
): string {
    const query = new URLSearchParams({ format });

    for (const [key, value] of Object.entries(exportSearchParams)) {
        if (value !== undefined) {
            query.set(key, value);
        }
    }

    return `/concessions/export?${query}`;
}

function toResultRange(result: PaginatedResult<unknown>) {
    const to = Math.min(result.page * result.pageSize, result.total);
    const first = (result.page - 1) * result.pageSize + 1;

    return {
        from: to === 0 ? 0 : Math.min(first, to),
        to,
        total: result.total,
    };
}

export async function PublicConcessionsRegister({
    searchParams,
    actions,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
    readonly actions?: React.ReactNode;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: publicConcessionSortableColumns,
        pageSize: publicConcessionPageSize,
        searchParam: publicConcessionSearchParam,
    });
    const criteria = parsePublicConcessionFilters(searchParams);

    // One query: each row already carries its concedent and the procedure the
    // concession came from, so the page needs no follow-up reads to render.
    const [t, locale, result] = await Promise.all([
        getTranslator(),
        getRequestLocale(),
        publicConcessionRegisterReadOnlyRepository.findAll({
            ...query,
            ...criteria,
        }),
    ]);

    const listProps = buildListTableProps(query, result, {
        searchParam: publicConcessionSearchParam,
    });
    // buildListTableProps only knows the sort/page parameters, so the register's
    // own filters have to be merged back in or every page link would drop them.
    const filterSearchParams = publicConcessionFiltersToSearchParams(criteria);
    const pagination = {
        ...listProps.pagination,
        searchParams: {
            ...listProps.pagination.searchParams,
            ...filterSearchParams,
        },
    };
    // The export covers every matching row rather than one page, so it carries
    // the filters and sort but never the page number.
    const exportSearchParams = {
        ...filterSearchParams,
        ...(query.sortBy ? { sort: query.sortBy, dir: query.order } : {}),
    };

    const range = toResultRange(result);
    // The pickers bound each other, so a reversed period reaches the server only
    // from a hand-edited or stale link. It matches nothing by design, which
    // would otherwise render as an unexplained empty register.
    const hasReversedRange =
        isReversedDayRange(criteria.openedFrom, criteria.openedTo) ||
        isReversedDayRange(
            criteria.contractSignedFrom,
            criteria.contractSignedTo,
        ) ||
        isReversedDayRange(
            criteria.contractStartsFrom,
            criteria.contractStartsTo,
        ) ||
        isReversedDayRange(criteria.terminatedFrom, criteria.terminatedTo);

    return (
        <section className="grid gap-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-blacks-600">
                    {t(str.concessions.publicRegister.resultRange, range)}
                </span>
                <div className="flex items-center gap-2">
                    {actions}
                    <PublicConcessionsExportMenu
                        excelHref={toExportHref("xlsx", exportSearchParams)}
                        csvHref={toExportHref("csv", exportSearchParams)}
                    />
                    <PublicConcessionsFilterDialog
                        appliedFilters={toFilterFormState(criteria, query)}
                    />
                </div>
            </div>
            <PublicConcessionsAppliedFilters
                criteria={criteria}
                locale={locale}
                sortSearchParams={listProps.sorting.searchParams}
                t={t}
            />
            {hasReversedRange && (
                <p className="text-destructive text-sm" role="alert">
                    {t(str.concessions.publicRegister.filters.reversedRange)}
                </p>
            )}
            {result.items.length === 0 ? (
                <p className="text-blacks-600">
                    {t(str.concessions.publicRegister.empty)}
                </p>
            ) : (
                <ul className="grid gap-3">
                    {result.items.map((item) => (
                        <PublicConcessionCard
                            key={item.id}
                            item={item}
                            locale={locale}
                            t={t}
                        />
                    ))}
                </ul>
            )}
            <NkrPagination {...pagination} />
        </section>
    );
}
