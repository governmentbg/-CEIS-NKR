import Link from "next/link";
import { formatDate } from "@/building-blocks/application/format";
import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import {
    ConcessionLaw,
    isValidConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import { AmendmentDraftBadge } from "@/components/common/amendment-draft-badge";
import { AwaitingEnrichmentBadge } from "@/components/common/awaiting-enrichment-badge";
import { ConcessionStatusBadge } from "@/components/common/concession-status-badge";
import { MigratedRecordsAwaitingEnrichmentListBanner } from "@/components/common/migrated-records-awaiting-enrichment-list-banner";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableFilter,
    NkrTableRow,
    NkrTableSearch,
} from "@/components/common/nkr-table";
import { cn, tw } from "@/components/lib/utils";
import {
    ConcessionStatus,
    isValidConcessionStatus,
} from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import type { ConcessionSortColumn } from "../../infrastructure/models/concession-read-models";
import { ConcessionAmendmentRowActions } from "../amendment/concession-amendment-row-actions";
import {
    ConcessionLawBadge,
    ConcessionThresholdBadge,
} from "../concession-badges/concession-badges";

const SORTABLE_COLUMNS = [
    "concessionName",
    "law",
    "status",
    "createdAt",
] as const satisfies readonly ConcessionSortColumn[];

const STATUS_FILTER_PARAM = "status";
const LAW_FILTER_PARAM = "law";
const AWAITING_ENRICHMENT_PARAM = "awaitingEnrichment";

const statusFilterOptions = [
    {
        value: ConcessionStatus.Draft,
        keyword: str.concessions.status.draft,
    },
    {
        value: ConcessionStatus.PendingPublication,
        keyword: str.concessions.status.pendingPublication,
    },
    {
        value: ConcessionStatus.Open,
        keyword: str.concessions.status.open,
    },
    {
        value: ConcessionStatus.Terminated,
        keyword: str.concessions.status.terminated,
    },
] as const;

// ЗК is offered even though it has no manual create path: a concedent's list
// carries the concessions its completed procedures produced.
const lawFilterOptions = [
    {
        value: ConcessionLaw.Zk,
        keyword: str.concessions.law.zk,
    },
    {
        value: ConcessionLaw.Zuchk,
        keyword: str.concessions.law.zuchk,
    },
    {
        value: ConcessionLaw.Zpb,
        keyword: str.concessions.law.zpb,
    },
    {
        value: ConcessionLaw.Zv,
        keyword: str.concessions.law.zv,
    },
] as const;

const subjectTypeKeywords: Record<ConcessionSubjectType, Keyword> = {
    [ConcessionSubjectType.Construction]:
        str.concessions.subjectType.construction,
    [ConcessionSubjectType.Services]: str.concessions.subjectType.services,
    [ConcessionSubjectType.Use]: str.concessions.subjectType.use,
    [ConcessionSubjectType.MineralWater]:
        str.concessions.subjectType.mineralWater,
    [ConcessionSubjectType.SeaBeach]: str.concessions.subjectType.seaBeach,
    [ConcessionSubjectType.UndergroundResources]:
        str.concessions.subjectType.undergroundResources,
    [ConcessionSubjectType.NaturalResources]:
        str.concessions.subjectType.naturalResources,
    [ConcessionSubjectType.LegacyUseZk2018]:
        str.common.migratedRecord.legacySubjectTypes.useZk2018,
    [ConcessionSubjectType.LegacyConstructionZk2006]:
        str.common.migratedRecord.legacySubjectTypes.constructionZk2006,
    [ConcessionSubjectType.LegacyServicesZk2006]:
        str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
    [ConcessionSubjectType.LegacySpecialUseStatePropertyZk1995]:
        str.common.migratedRecord.legacySubjectTypes
            .specialUseStatePropertyZk1995,
    [ConcessionSubjectType.LegacySpecialUseMunicipalPropertyZos]:
        str.common.migratedRecord.legacySubjectTypes
            .specialUseMunicipalPropertyZos,
};

// Drops anything the enum does not recognize, so a hand-edited URL narrows the
// list to values the filter itself offers or not at all.
function parseFilter<TValue extends string>(
    searchParams: Readonly<Record<string, string | undefined>>,
    param: string,
    isValid: (value: string) => value is TValue,
): readonly TValue[] {
    const raw = searchParams[param];
    if (!raw) {
        return [];
    }

    const seen = new Set<TValue>();
    for (const value of raw.split(",")) {
        if (isValid(value)) {
            seen.add(value);
        }
    }
    return [...seen];
}

export async function ConcessionsTable({
    organizationId,
    searchParams,
}: {
    readonly organizationId: string;
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: SORTABLE_COLUMNS,
    });
    const statuses = parseFilter(
        searchParams,
        STATUS_FILTER_PARAM,
        isValidConcessionStatus,
    );
    const laws = parseFilter(
        searchParams,
        LAW_FILTER_PARAM,
        isValidConcessionLaw,
    );

    const isAwaitingEnrichment =
        searchParams[AWAITING_ENRICHMENT_PARAM] === "1";

    const [t, result, awaitingEnrichmentCount] = await Promise.all([
        getTranslator(),
        concessionReadOnlyRepository.findAll({
            ...query,
            concedentOrganizationId: organizationId,
            statuses,
            laws,
            isAwaitingEnrichment,
        }),
        concessionReadOnlyRepository.countAwaitingEnrichment(organizationId),
    ]);

    const concessions = result.items;
    const listProps = buildListTableProps(query, result);

    const linkSearchParams = {
        ...listProps.sorting.searchParams,
        ...(statuses.length
            ? { [STATUS_FILTER_PARAM]: statuses.join(",") }
            : {}),
        ...(laws.length ? { [LAW_FILTER_PARAM]: laws.join(",") } : {}),
        ...(isAwaitingEnrichment ? { [AWAITING_ENRICHMENT_PARAM]: "1" } : {}),
    };
    const sorting = { ...listProps.sorting, searchParams: linkSearchParams };
    const pagination = {
        ...listProps.pagination,
        searchParams: linkSearchParams,
    };

    return (
        <section className="grid gap-4">
            <MigratedRecordsAwaitingEnrichmentListBanner
                clearFilterHref="?"
                count={awaitingEnrichmentCount}
                filterHref={`?${AWAITING_ENRICHMENT_PARAM}=1`}
                isFiltered={isAwaitingEnrichment}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <NkrTableSearch defaultValue={query.search} />
                <NkrTableFilter
                    label={str.concessions.myConcessions.table.filter}
                    sections={[
                        {
                            param: STATUS_FILTER_PARAM,
                            options: statusFilterOptions,
                            label: str.concessions.myConcessions.table
                                .filterStatus,
                        },
                        {
                            param: LAW_FILTER_PARAM,
                            options: lawFilterOptions,
                            label: str.concessions.myConcessions.table
                                .filterLaw,
                        },
                    ]}
                />
            </div>
            <NkrTable
                headers={[
                    {
                        key: "concessionName",
                        keyword: str.concessions.myConcessions.table.name,
                        width: 24,
                        sortable: true,
                    },
                    {
                        key: "publicationNumber",
                        keyword:
                            str.concessions.myConcessions.table
                                .publicationNumber,
                        width: 16,
                    },
                    {
                        key: "law",
                        keyword: str.concessions.myConcessions.table.law,
                        width: 12,
                        sortable: true,
                    },
                    {
                        key: "concessionSubjectType",
                        keyword: str.concessions.myConcessions.table.subject,
                        width: 13,
                    },
                    {
                        key: "status",
                        keyword: str.concessions.myConcessions.table.status,
                        width: 18,
                        sortable: true,
                    },
                    {
                        key: "createdAt",
                        keyword: str.concessions.myConcessions.table.createdAt,
                        width: 13,
                        sortable: true,
                    },
                    {
                        key: "amendmentActions",
                        widthClassName: tw`w-12`,
                        align: "right" as const,
                    },
                ]}
                sorting={sorting}
                pagination={pagination}
            >
                {concessions.length ? (
                    concessions.map((concession) => (
                        <NkrTableRow
                            key={concession.id}
                            className={cn(
                                concession.isAwaitingEnrichment &&
                                    "bg-orange-50/40 hover:bg-orange-50",
                            )}
                        >
                            <NkrTableCell
                                className={cn(
                                    "font-medium",
                                    concession.isAwaitingEnrichment &&
                                        "shadow-[inset_3px_0_0_var(--color-orange-400)]",
                                )}
                            >
                                <div className="wrap-break-word">
                                    <ConcessionThresholdBadge
                                        isAboveEuropeanThreshold={
                                            concession.isAboveEuropeanThreshold
                                        }
                                        className="mr-2 align-middle"
                                    />
                                    <Link
                                        className="align-middle text-blue-900 hover:underline"
                                        href={`/concedent/${organizationId}/concessions/${concession.id}`}
                                    >
                                        {concession.concessionName}
                                    </Link>
                                    {concession.isAwaitingEnrichment && (
                                        <AwaitingEnrichmentBadge className="mt-1.5 flex" />
                                    )}
                                </div>
                            </NkrTableCell>
                            <NkrTableCell>
                                <div className="grid justify-items-start gap-1.5">
                                    {concession.publicationNumber ??
                                        t(
                                            str.concessions.myConcessions.table
                                                .notPublished,
                                        )}
                                    {concession.amendmentId !== null &&
                                        (concession.amendmentStatus ===
                                            ConcessionStatus.Draft ||
                                            concession.isAmendmentAwaitingGazetteConfirmation) && (
                                            <AmendmentDraftBadge
                                                href={`/concedent/${organizationId}/concessions/${concession.amendmentId}`}
                                                tooltipKeyword={
                                                    str.amendmentDraft
                                                        .concessionTooltip
                                                }
                                            />
                                        )}
                                </div>
                            </NkrTableCell>
                            <NkrTableCell>
                                <ConcessionLawBadge
                                    law={concession.law}
                                    origin={concession.origin}
                                />
                            </NkrTableCell>
                            <NkrTableCell>
                                {concession.concessionSubjectType !== null &&
                                    t(
                                        subjectTypeKeywords[
                                            concession.concessionSubjectType
                                        ],
                                    )}
                            </NkrTableCell>
                            <NkrTableCell>
                                <ConcessionStatusBadge
                                    status={concession.status}
                                />
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(concession.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                <ConcessionAmendmentRowActions
                                    amendmentId={concession.amendmentId}
                                    amendmentStatus={concession.amendmentStatus}
                                    canCreateAmendment={
                                        concession.canCreateAmendment
                                    }
                                    canDelete={concession.canDelete}
                                    concessionId={concession.id}
                                    isAwaitingEnrichment={
                                        concession.isAwaitingEnrichment
                                    }
                                    isEnrichedThroughWorkingCopy={
                                        concession.isEnrichedThroughWorkingCopy
                                    }
                                    isAwaitingGazetteConfirmation={
                                        concession.isAmendmentAwaitingGazetteConfirmation
                                    }
                                    organizationId={organizationId}
                                />
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={7}
                        keyword={str.concessions.myConcessions.table.empty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
