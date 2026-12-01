import Link from "next/link";
import { formatDate } from "@/building-blocks/application/format";
import { str } from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import { AmendmentDraftBadge } from "@/components/common/amendment-draft-badge";
import { AwaitingEnrichmentBadge } from "@/components/common/awaiting-enrichment-badge";
import { MigratedRecordsAwaitingEnrichmentListBanner } from "@/components/common/migrated-records-awaiting-enrichment-list-banner";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableFilter,
    NkrTableRow,
    NkrTableSearch,
} from "@/components/common/nkr-table";
import { ProcedureBatchStatusBadge } from "@/components/common/procedure-batch-status-badge";
import { ProcedureBatchTimelineBadge } from "@/components/common/procedure-batch-timeline-badge";
import { ProcedureStatusBadge } from "@/components/common/procedure-status-badge";
import { cn, tw } from "@/components/lib/utils";
import {
    isValidProcedureStatus,
    ProcedureStatus,
} from "../../domain/procedure-status";
import type { ProcedureSortColumn } from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import { ProcedureAmendmentRowActions } from "../amendment/procedure-amendment-row-actions";
import { ProcedureThresholdBadge } from "../procedure-badges/procedure-badges";
import { toWorkspaceBatchTimelineEntries } from "../procedure-batch/procedure-batch-timeline-entries";

const SORTABLE_COLUMNS = [
    "concessionName",
    "status",
    "createdAt",
] as const satisfies readonly ProcedureSortColumn[];

const STATUS_FILTER_PARAM = "status";
const AWAITING_ENRICHMENT_PARAM = "awaitingEnrichment";

const statusFilterOptions = [
    {
        value: ProcedureStatus.Draft,
        keyword: str.procedures.myProcedures.statuses.draft,
    },
    {
        value: ProcedureStatus.PendingPublication,
        keyword: str.procedures.myProcedures.statuses.pendingPublication,
    },
    {
        value: ProcedureStatus.Open,
        keyword: str.procedures.myProcedures.statuses.open,
    },
    {
        value: ProcedureStatus.Suspended,
        keyword: str.procedures.myProcedures.statuses.suspended,
    },
    {
        value: ProcedureStatus.Completed,
        keyword: str.procedures.myProcedures.statuses.completed,
    },
    {
        value: ProcedureStatus.Terminated,
        keyword: str.procedures.myProcedures.statuses.terminated,
    },
] as const;

function parseStatusFilter(
    searchParams: Readonly<Record<string, string | undefined>>,
): readonly ProcedureStatus[] {
    const raw = searchParams[STATUS_FILTER_PARAM];
    if (!raw) {
        return [];
    }

    const seen = new Set<ProcedureStatus>();
    for (const value of raw.split(",")) {
        if (isValidProcedureStatus(value)) {
            seen.add(value);
        }
    }
    return [...seen];
}

export async function ProceduresTable({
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
    const statuses = parseStatusFilter(searchParams);
    const isAwaitingEnrichment =
        searchParams[AWAITING_ENRICHMENT_PARAM] === "1";

    const [result, awaitingEnrichmentCount] = await Promise.all([
        procedureReadOnlyRepository.findAll({
            ...query,
            concedentOrganizationId: organizationId,
            statuses,
            isAwaitingEnrichment,
        }),
        procedureReadOnlyRepository.countAwaitingEnrichment(organizationId),
    ]);

    const procedures = result.items;
    const listProps = buildListTableProps(query, result);

    const linkSearchParams = {
        ...listProps.sorting.searchParams,
        ...(statuses.length
            ? { [STATUS_FILTER_PARAM]: statuses.join(",") }
            : {}),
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
                    label={str.procedures.myProcedures.table.filter}
                    sections={[
                        {
                            param: STATUS_FILTER_PARAM,
                            options: statusFilterOptions,
                            label: str.procedures.myProcedures.table
                                .filterStatus,
                        },
                    ]}
                />
            </div>
            <NkrTable
                headers={[
                    {
                        key: "concessionName",
                        keyword: str.procedures.myProcedures.table.name,
                        width: 40,
                        sortable: true,
                    },
                    {
                        key: "publicationNumber",
                        keyword:
                            str.procedures.myProcedures.table.publicationNumber,
                        width: 20,
                    },
                    {
                        key: "status",
                        keyword: str.procedures.myProcedures.table.status,
                        width: 20,
                        sortable: true,
                    },
                    {
                        key: "createdAt",
                        keyword: str.procedures.myProcedures.table.createdAt,
                        width: 20,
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
                {procedures.length ? (
                    procedures.map((procedure) => (
                        <NkrTableRow
                            key={procedure.id}
                            className={cn(
                                procedure.isAwaitingEnrichment &&
                                    "bg-orange-50/40 hover:bg-orange-50",
                            )}
                        >
                            <NkrTableCell
                                className={cn(
                                    "font-medium",
                                    procedure.isAwaitingEnrichment &&
                                        "shadow-[inset_3px_0_0_var(--color-orange-400)]",
                                )}
                            >
                                <div className="wrap-break-word">
                                    <ProcedureThresholdBadge
                                        isAboveEuropeanThreshold={
                                            procedure.isAboveEuropeanThreshold
                                        }
                                        className="mr-2 align-middle"
                                    />
                                    <Link
                                        className="align-middle text-blue-900 hover:underline"
                                        href={`/concedent/${organizationId}/procedures/${procedure.id}`}
                                    >
                                        {procedure.concessionName}
                                    </Link>
                                    {procedure.isAwaitingEnrichment && (
                                        <AwaitingEnrichmentBadge className="mt-1.5 flex" />
                                    )}
                                </div>
                            </NkrTableCell>
                            <NkrTableCell>
                                <div className="grid justify-items-start gap-1.5">
                                    {procedure.publicationNumber}
                                    {procedure.batchStatus !== null && (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <ProcedureBatchStatusBadge
                                                status={procedure.batchStatus}
                                            />
                                            <ProcedureBatchTimelineBadge
                                                currentProcedureId={
                                                    procedure.id
                                                }
                                                entries={toWorkspaceBatchTimelineEntries(
                                                    organizationId,
                                                    procedure.batchProcedures,
                                                )}
                                            />
                                        </div>
                                    )}
                                    {procedure.amendmentId !== null &&
                                        (procedure.amendmentStatus ===
                                            ProcedureStatus.Draft ||
                                            procedure.isAmendmentAwaitingGazetteConfirmation) && (
                                            <AmendmentDraftBadge
                                                href={`/concedent/${organizationId}/procedures/${procedure.amendmentId}`}
                                                tooltipKeyword={
                                                    str.amendmentDraft
                                                        .procedureTooltip
                                                }
                                            />
                                        )}
                                </div>
                            </NkrTableCell>
                            <NkrTableCell>
                                <ProcedureStatusBadge
                                    status={procedure.status}
                                />
                            </NkrTableCell>
                            <NkrTableCell>
                                {formatDate(procedure.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                <ProcedureAmendmentRowActions
                                    amendmentId={procedure.amendmentId}
                                    amendmentStatus={procedure.amendmentStatus}
                                    canCreateAmendment={
                                        procedure.canCreateAmendment
                                    }
                                    isAwaitingEnrichment={
                                        procedure.isAwaitingEnrichment
                                    }
                                    isAwaitingGazetteConfirmation={
                                        procedure.isAmendmentAwaitingGazetteConfirmation
                                    }
                                    canDelete={procedure.canDelete}
                                    organizationId={organizationId}
                                    procedureId={procedure.id}
                                />
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={5}
                        keyword={str.procedures.myProcedures.table.empty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
