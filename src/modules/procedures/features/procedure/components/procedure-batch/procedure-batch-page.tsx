import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { formatDate } from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import {
    NkrTable,
    NkrTableCell,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { ProcedureBatchStatusBadge } from "@/components/common/procedure-batch-status-badge";
import {
    procedureBatchTimelineKind,
    procedureBatchTimelineKindKeywords,
} from "@/components/common/procedure-batch-timeline";
import { ProcedureStatusBadge } from "@/components/common/procedure-status-badge";
import { cn } from "@/components/lib/utils";
import { Badge } from "@/components/ui/badge";
import { getProcedureBatchView } from "../../application/get-procedure-batch-view/get-procedure-batch-view";
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { ProcedurePageShell } from "../procedure-page-shell/procedure-page-shell";
import { ProcedureBatchTabs } from "./procedure-batch-tabs";

// The closing section is passed in by the route: it belongs to the closing
// report feature, which reads this feature, so it cannot be imported here.
export async function ProcedureBatchPage({
    closingSection,
    organizationId,
    procedureId,
}: {
    readonly closingSection: ReactNode;
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const [batch, t] = await Promise.all([
        getProcedureBatchView(procedureId),
        getTranslator(),
    ]);

    // The view authorizes by the file's concedent; the URL must also name that
    // concedent and one of the file's own procedures, as the complaint layout
    // requires of its ids.
    if (
        batch?.concedentOrganizationId !== organizationId ||
        !batch.procedures.some((procedure) => procedure.id === procedureId)
    ) {
        notFound();
    }

    // Only a file migrated closed lacks its closing date (ADR migration-0006).
    const closedOnText =
        batch.closedOn === null
            ? t(str.procedures.batch.closedOnUnknown)
            : t(str.procedures.batch.closedOn, {
                  date: formatDate(batch.closedOn),
              });
    const proceduresPath = `/concedent/${organizationId}/procedures`;

    return (
        <ProcedurePageShell title={str.procedures.detail.steps.batchTitle}>
            <div className="flex flex-col gap-8">
                <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-xl font-bold">
                            {batch.publicationNumber}
                        </span>
                        <ProcedureBatchStatusBadge status={batch.status} />
                    </div>
                    {batch.status === ProcedureBatchStatus.Closed && (
                        <p className="text-sm text-muted-foreground">
                            {closedOnText}
                        </p>
                    )}
                </div>

                <ProcedureBatchTabs
                    closingPanel={closingSection}
                    proceduresPanel={
                        <div className="grid gap-3">
                            <NkrTable
                                headers={[
                                    {
                                        key: "ordinal",
                                        keyword:
                                            str.procedures.batch
                                                .proceduresOrdinal,
                                        width: 6,
                                    },
                                    {
                                        key: "concessionName",
                                        keyword:
                                            str.procedures.batch.proceduresName,
                                        width: 44,
                                    },
                                    {
                                        key: "createdAt",
                                        keyword:
                                            str.procedures.batch
                                                .proceduresCreatedAt,
                                        width: 15,
                                    },
                                    {
                                        key: "publishedAt",
                                        keyword:
                                            str.procedures.batch
                                                .proceduresPublishedAt,
                                        width: 15,
                                    },
                                    {
                                        key: "status",
                                        keyword:
                                            str.procedures.batch
                                                .proceduresStatus,
                                        width: 20,
                                    },
                                ]}
                            >
                                {batch.procedures.map((procedure, index) => {
                                    const isCurrent =
                                        procedure.id === procedureId;
                                    const publishedAt =
                                        procedure.noticePublishedAt === null
                                            ? t(
                                                  str.procedures.batch
                                                      .proceduresNotPublished,
                                              )
                                            : formatDate(
                                                  procedure.noticePublishedAt,
                                              );

                                    return (
                                        <NkrTableRow
                                            aria-current={
                                                isCurrent ? "true" : undefined
                                            }
                                            className={cn(
                                                isCurrent && "bg-blue-50",
                                            )}
                                            key={procedure.id}
                                        >
                                            <NkrTableCell
                                                className={cn(
                                                    isCurrent && "font-bold",
                                                )}
                                            >
                                                {index + 1}
                                            </NkrTableCell>
                                            <NkrTableCell
                                                className={cn(
                                                    "wrap-break-word",
                                                    isCurrent && "font-bold",
                                                )}
                                            >
                                                <div className="grid justify-items-start gap-1.5">
                                                    <Link
                                                        className="text-blue-900 hover:underline"
                                                        href={`${proceduresPath}/${procedure.id}`}
                                                    >
                                                        {
                                                            procedure.concessionName
                                                        }
                                                    </Link>
                                                    <Badge variant="muted">
                                                        {t(
                                                            procedureBatchTimelineKindKeywords[
                                                                procedureBatchTimelineKind(
                                                                    procedure,
                                                                )
                                                            ],
                                                        )}
                                                    </Badge>
                                                </div>
                                            </NkrTableCell>
                                            <NkrTableCell>
                                                {formatDate(
                                                    procedure.createdAt,
                                                )}
                                            </NkrTableCell>
                                            <NkrTableCell>
                                                {publishedAt}
                                            </NkrTableCell>
                                            <NkrTableCell>
                                                <ProcedureStatusBadge
                                                    status={procedure.status}
                                                />
                                            </NkrTableCell>
                                        </NkrTableRow>
                                    );
                                })}
                            </NkrTable>
                            <p className="text-sm text-muted-foreground">
                                {t(str.procedures.batch.proceduresFootnote)}
                            </p>
                        </div>
                    }
                />
            </div>
        </ProcedurePageShell>
    );
}
