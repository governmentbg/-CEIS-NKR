import { formatDateTimeWithSeconds } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableRow,
    NkrTableSearch,
} from "@/components/common/nkr-table";
import {
    buildModuleOptions,
    buildOperationOptions,
    buildSearchScopeOptions,
    formatApplicationLogContext,
    translateModuleType,
    translateOperationType,
} from "../../application/application-log-labels";
import { parseApplicationLogQuery } from "../../application/parse-application-log-query";
import {
    applicationLogPageSizes,
    applicationLogSearchParamNames,
} from "../../domain/application-log-search";
import { applicationLogReadOnlyRepository } from "../../infrastructure/application-log-read-only-repository";
import { ApplicationLogExportLink } from "./application-log-export-link";
import {
    ApplicationLogFilters,
    ApplicationLogPageSizeFilter,
    ApplicationLogSearchScopeFilter,
} from "./application-log-filters";

const columnCount = 7;

export async function ApplicationLogTable({
    searchParams,
    exportHref,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
    readonly exportHref: string;
}) {
    const query = parseApplicationLogQuery(searchParams);

    const [t, result] = await Promise.all([
        getTranslator(),
        applicationLogReadOnlyRepository.findAll(query),
    ]);

    const entries = result.items;
    const listProps = buildListTableProps(query, result, {
        pageParam: applicationLogSearchParamNames.page,
        sortParam: applicationLogSearchParamNames.sort,
        dirParam: applicationLogSearchParamNames.direction,
        searchParam: applicationLogSearchParamNames.search,
    });

    // The canonical link parameters cover only page/sort/search, so the log's
    // own filters are merged back in or a sort or page link would drop them.
    const linkSearchParams = {
        ...listProps.sorting.searchParams,
        [applicationLogSearchParamNames.scope]: query.searchScope,
        [applicationLogSearchParamNames.pageSize]: String(query.pageSize),
        [applicationLogSearchParamNames.module]: query.moduleType,
        [applicationLogSearchParamNames.action]: query.operationType,
        [applicationLogSearchParamNames.from]:
            searchParams[applicationLogSearchParamNames.from],
        [applicationLogSearchParamNames.to]:
            searchParams[applicationLogSearchParamNames.to],
    };

    const headers = [
        {
            key: "name",
            keyword: str.core.applicationLog.table.name,
            width: 14,
            sortable: true,
        },
        {
            key: "email",
            keyword: str.core.applicationLog.table.email,
            width: 16,
            sortable: true,
        },
        {
            key: "action",
            keyword: str.core.applicationLog.table.action,
            width: 14,
        },
        {
            key: "module",
            keyword: str.core.applicationLog.table.module,
            width: 10,
        },
        {
            key: "context",
            keyword: str.core.applicationLog.table.context,
            width: 22,
        },
        {
            key: "createdAt",
            keyword: str.core.applicationLog.table.createdAt,
            width: 13,
            sortable: true,
        },
        {
            key: "ipAddress",
            keyword: str.core.applicationLog.table.ipAddress,
            width: 11,
            sortable: true,
        },
    ] as const;

    return (
        <section className="grid gap-4">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
                <NkrTableSearch
                    defaultValue={query.search}
                    searchParam={applicationLogSearchParamNames.search}
                    pageParam={applicationLogSearchParamNames.page}
                    placeholder={str.core.applicationLog.searchPlaceholder}
                    clearLabel={str.core.applicationLog.clearSearch}
                />
                <ApplicationLogSearchScopeFilter
                    paramNames={applicationLogSearchParamNames}
                    options={buildSearchScopeOptions(t)}
                    scope={query.searchScope}
                />
            </div>
            <ApplicationLogFilters
                paramNames={applicationLogSearchParamNames}
                moduleOptions={buildModuleOptions(t)}
                actionOptions={buildOperationOptions(query.moduleType, t)}
                module={query.moduleType ?? null}
                action={query.operationType ?? null}
                from={searchParams[applicationLogSearchParamNames.from] ?? null}
                to={searchParams[applicationLogSearchParamNames.to] ?? null}
            />
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-slate-500">
                    {t(str.core.applicationLog.total, { count: result.total })}
                </p>
                <div className="flex items-center gap-2">
                    <ApplicationLogPageSizeFilter
                        paramNames={applicationLogSearchParamNames}
                        options={applicationLogPageSizes.map((size) => ({
                            value: String(size),
                            label: String(size),
                        }))}
                        pageSize={String(query.pageSize)}
                    />
                    <ApplicationLogExportLink href={exportHref} />
                </div>
            </div>
            <NkrTable
                headers={headers}
                pagination={{
                    ...listProps.pagination,
                    searchParams: linkSearchParams,
                    pageParam: applicationLogSearchParamNames.page,
                }}
                sorting={{
                    ...listProps.sorting,
                    searchParams: linkSearchParams,
                    sortParam: applicationLogSearchParamNames.sort,
                    dirParam: applicationLogSearchParamNames.direction,
                    pageParam: applicationLogSearchParamNames.page,
                }}
            >
                {entries.length ? (
                    entries.map((entry) => (
                        <NkrTableRow key={entry.id}>
                            <NkrTableCell className="font-medium">
                                {entry.createdByUserName ?? "-"}
                            </NkrTableCell>
                            <NkrTableCell>
                                {entry.createdByUserEmail ?? "-"}
                            </NkrTableCell>
                            <NkrTableCell>
                                {translateOperationType(entry.operationType, t)}
                            </NkrTableCell>
                            <NkrTableCell>
                                {translateModuleType(entry.moduleType, t)}
                            </NkrTableCell>
                            <NkrTableCell className="text-slate-600">
                                {formatApplicationLogContext(entry.context) ||
                                    "-"}
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDateTimeWithSeconds(entry.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell>
                                {entry.ipAddress ?? "-"}
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={columnCount}
                        keyword={str.core.applicationLog.empty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
