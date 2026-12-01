import { getTranslator, str } from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import {
    buildListTableProps,
    type PaginatedResult,
} from "@/building-blocks/domain/pagination";
import { NkrPagination } from "@/components/common/nkr-pagination";
import { publicProcedureRegisterReadOnlyRepository } from "../infrastructure/public-procedure-register-read-only-repository";
import { PublicProcedureCard } from "./public-procedure-card";
import {
    isReversedDayRange,
    parsePublicProcedureFilters,
    publicProcedureFiltersToSearchParams,
    publicProcedurePageSize,
    publicProcedureSearchParam,
    publicProcedureSortableColumns,
} from "./public-procedure-register-filters";
import { PublicProceduresAppliedFilters } from "./public-procedures-applied-filters";
import { PublicProceduresExportMenu } from "./public-procedures-export-menu";
import { PublicProceduresFilterDialog } from "./public-procedures-filter-dialog";
import { toFilterFormState } from "./public-procedures-filter-form-state";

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

    return `/procedures/export?${query}`;
}

function toResultRange(result: PaginatedResult<unknown>) {
    return {
        from: result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1,
        to: Math.min(result.page * result.pageSize, result.total),
        total: result.total,
    };
}

export async function PublicProceduresRegister({
    searchParams,
    actions,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
    readonly actions?: React.ReactNode;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: publicProcedureSortableColumns,
        pageSize: publicProcedurePageSize,
        searchParam: publicProcedureSearchParam,
    });
    const criteria = parsePublicProcedureFilters(searchParams);

    // One query: each row already carries its concedent and the concession the
    // procedure produced, so the page needs no follow-up reads to render.
    const [t, result] = await Promise.all([
        getTranslator(),
        publicProcedureRegisterReadOnlyRepository.findAll({
            ...query,
            ...criteria,
        }),
    ]);

    const listProps = buildListTableProps(query, result, {
        searchParam: publicProcedureSearchParam,
    });
    // buildListTableProps only knows the sort/page parameters, so the register's
    // own filters have to be merged back in or every page link would drop them.
    const filterSearchParams = publicProcedureFiltersToSearchParams(criteria);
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
    const hasReversedRange = (
        [
            [criteria.openedFrom, criteria.openedTo],
            [criteria.terminatedFrom, criteria.terminatedTo],
            [criteria.finishedFrom, criteria.finishedTo],
            [criteria.suspendedFrom, criteria.suspendedTo],
            [criteria.resumedFrom, criteria.resumedTo],
        ] as const
    ).some(([from, to]) => isReversedDayRange(from, to));

    return (
        <section className="grid gap-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-blacks-600">
                    {t(str.procedures.publicRegister.resultRange, range)}
                </span>
                <div className="flex items-center gap-2">
                    {actions}
                    <PublicProceduresExportMenu
                        excelHref={toExportHref("xlsx", exportSearchParams)}
                        csvHref={toExportHref("csv", exportSearchParams)}
                    />
                    <PublicProceduresFilterDialog
                        appliedFilters={toFilterFormState(criteria, query)}
                    />
                </div>
            </div>
            <PublicProceduresAppliedFilters
                criteria={criteria}
                sortSearchParams={listProps.sorting.searchParams}
                t={t}
            />
            {hasReversedRange && (
                <p className="text-destructive text-sm" role="alert">
                    {t(str.procedures.publicRegister.filters.reversedRange)}
                </p>
            )}
            {result.items.length === 0 ? (
                <p className="text-blacks-600">
                    {t(str.procedures.publicRegister.empty)}
                </p>
            ) : (
                <ul className="grid gap-3">
                    {result.items.map((item) => (
                        <PublicProcedureCard key={item.id} item={item} t={t} />
                    ))}
                </ul>
            )}
            <NkrPagination {...pagination} />
        </section>
    );
}
