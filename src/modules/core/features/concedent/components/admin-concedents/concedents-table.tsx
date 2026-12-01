import Link from "next/link";
import { formatDate } from "@/building-blocks/application/format";
import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import {
    type ConcedentType,
    isValidConcedentType,
} from "@/building-blocks/domain/concedent-type";
import {
    isValidOrganizationStatus,
    type OrganizationStatus,
} from "@/building-blocks/domain/organization-status";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableFilter,
    NkrTableRow,
    NkrTableSearch,
} from "@/components/common/nkr-table";
import { NkrNameHistoryDialog } from "@/components/dialogs/nkr-name-history-dialog";
import { tw } from "@/components/lib/utils";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";
import type { ConcedentSortColumn } from "../../infrastructure/models/concedent-read-models";
import { ConcedentActionsMenu } from "./concedent-actions-menu";

const SORTABLE_COLUMNS = [
    "concedentName",
    "organizationName",
    "concedentType",
    "createdAt",
] as const satisfies readonly ConcedentSortColumn[];

const TYPE_FILTER_PARAM = "type";
const STATUS_FILTER_PARAM = "status";

const concedentTypeKeywords: Record<ConcedentType, Keyword> = {
    state: str.core.concedents.types.state,
    municipal: str.core.concedents.types.municipal,
};

const organizationStatusKeywords: Record<OrganizationStatus, Keyword> = {
    active: str.core.concedents.statuses.active,
    blocked: str.core.concedents.statuses.blocked,
};

const typeFilterOptions = [
    { value: "state", keyword: str.core.concedents.types.state },
    { value: "municipal", keyword: str.core.concedents.types.municipal },
] as const;

const statusFilterOptions = [
    { value: "active", keyword: str.core.concedents.statuses.active },
    { value: "blocked", keyword: str.core.concedents.statuses.blocked },
] as const;

function parseTypeFilter(
    searchParams: Readonly<Record<string, string | undefined>>,
): readonly ConcedentType[] {
    const raw = searchParams[TYPE_FILTER_PARAM];
    if (!raw) {
        return [];
    }

    const seen = new Set<ConcedentType>();
    for (const value of raw.split(",")) {
        if (isValidConcedentType(value)) {
            seen.add(value);
        }
    }
    return [...seen];
}

function parseStatusFilter(
    searchParams: Readonly<Record<string, string | undefined>>,
): readonly OrganizationStatus[] {
    const raw = searchParams[STATUS_FILTER_PARAM];
    if (!raw) {
        return [];
    }

    const seen = new Set<OrganizationStatus>();
    for (const value of raw.split(",")) {
        if (isValidOrganizationStatus(value)) {
            seen.add(value);
        }
    }
    return [...seen];
}

export async function ConcedentsTable({
    searchParams,
}: {
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: SORTABLE_COLUMNS,
    });
    const types = parseTypeFilter(searchParams);
    const statuses = parseStatusFilter(searchParams);

    const [t, result] = await Promise.all([
        getTranslator(),
        concedentReadOnlyRepository.findAll({ ...query, types, statuses }),
    ]);

    const concedents = result.items;
    const listProps = buildListTableProps(query, result);

    const linkSearchParams = {
        ...listProps.sorting.searchParams,
        ...(types.length ? { [TYPE_FILTER_PARAM]: types.join(",") } : {}),
        ...(statuses.length
            ? { [STATUS_FILTER_PARAM]: statuses.join(",") }
            : {}),
    };
    const sorting = { ...listProps.sorting, searchParams: linkSearchParams };
    const pagination = {
        ...listProps.pagination,
        searchParams: linkSearchParams,
    };

    return (
        <section className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <NkrTableSearch defaultValue={query.search} />
                <NkrTableFilter
                    label={str.core.concedents.table.filter}
                    sections={[
                        {
                            param: TYPE_FILTER_PARAM,
                            options: typeFilterOptions,
                            label: str.core.concedents.table.filterType,
                        },
                        {
                            param: STATUS_FILTER_PARAM,
                            options: statusFilterOptions,
                            label: str.core.concedents.table.filterStatus,
                        },
                    ]}
                />
            </div>
            <NkrTable
                headers={[
                    {
                        key: "concedentName",
                        keyword: str.core.concedents.table.name,
                        width: 26,
                        sortable: true,
                    },
                    {
                        key: "organizationName",
                        keyword: str.core.concedents.table.orgName,
                        width: 26,
                        sortable: true,
                    },
                    {
                        key: "concedentType",
                        keyword: str.core.concedents.table.type,
                        width: 16,
                        sortable: true,
                    },
                    {
                        key: "status",
                        keyword: str.core.concedents.table.status,
                        width: 14,
                    },
                    {
                        key: "createdAt",
                        keyword: str.core.concedents.table.createdAt,
                        width: 18,
                        sortable: true,
                    },
                    {
                        key: "actions",
                        widthClassName: tw`w-12`,
                        align: "right" as const,
                    },
                ]}
                sorting={sorting}
                pagination={pagination}
            >
                {concedents.length ? (
                    concedents.map((concedent) => (
                        <NkrTableRow key={concedent.id}>
                            <NkrTableCell className="font-medium">
                                <span className="flex items-center gap-1.5">
                                    <Link
                                        className="text-[#2b5279] underline-offset-2 hover:underline"
                                        href={`/admin/concedents/${concedent.id}`}
                                    >
                                        {concedent.concedentName}
                                    </Link>
                                    <NkrNameHistoryDialog
                                        entries={concedent.concedentNameHistory}
                                        titleKeyword={
                                            str.core.concedents.nameHistory
                                                .concedentNameTitle
                                        }
                                    />
                                </span>
                            </NkrTableCell>
                            <NkrTableCell>
                                <span className="flex items-center gap-1.5">
                                    {concedent.organizationName}
                                    <NkrNameHistoryDialog
                                        entries={
                                            concedent.organizationNameHistory
                                        }
                                        titleKeyword={
                                            str.core.concedents.nameHistory
                                                .organizationNameTitle
                                        }
                                    />
                                </span>
                            </NkrTableCell>
                            <NkrTableCell>
                                {t(
                                    concedentTypeKeywords[
                                        concedent.concedentType
                                    ],
                                )}
                            </NkrTableCell>
                            <NkrTableCell>
                                {t(
                                    organizationStatusKeywords[
                                        concedent.organizationStatus
                                    ],
                                )}
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(concedent.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                <ConcedentActionsMenu
                                    organizationId={concedent.organizationId}
                                    status={concedent.organizationStatus}
                                />
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={6}
                        keyword={str.core.concedents.table.empty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
