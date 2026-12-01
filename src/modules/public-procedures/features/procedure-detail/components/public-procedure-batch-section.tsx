import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { NkrFieldValue } from "@/components/common/nkr-field-value";
import { ProcedureBatchStatusBadge } from "@/components/common/procedure-batch-status-badge";
import { ProcedureBatchTimelineBadge } from "@/components/common/procedure-batch-timeline-badge";
import { Button } from "@/components/ui/button";
import {
    PublicProcedureBatchStatus,
    toPublicBatchTimelineEntries,
} from "../../procedure-register";
import type { PublicProcedureDetail } from "../infrastructure/models/public-procedure-detail-read-models";
import { PublicProcedureDetailSection } from "./public-procedure-detail-section";
import { buildBatchClosingDocumentDownloadHref } from "./public-procedure-download-links";

// The registry file the procedure is entered in: its number and status and,
// once closed, the closing date and the closing document. The concession name
// sits beside the number so the page is identifiable at a glance. A section of its own
// rather than a field of the basic data, because the closed state stacks three
// lines and a download, which left the neighbouring grid cells mostly empty.
// The number already ends in the publication date, so the date is not repeated.
export function PublicProcedureBatchSection({
    detail,
    t,
}: {
    readonly detail: PublicProcedureDetail;
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.batch;
    // Only a file migrated closed lacks its closing date (ADR migration-0006).
    const closedOnText =
        detail.batchClosedOn === null
            ? t(labels.closedOnUnknown)
            : t(labels.closedOn, { date: formatDate(detail.batchClosedOn) });

    return (
        <PublicProcedureDetailSection id="batch" title={t(labels.title)}>
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-blacks-200 p-4">
                <div className="grid flex-1 gap-4 md:grid-cols-[auto_1fr] md:gap-x-10">
                    <NkrFieldValue
                        label={t(labels.publicationNumber)}
                        value={
                            <span className="grid gap-1">
                                <span className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">
                                        {detail.publicationNumber}
                                    </span>
                                    {detail.batchStatus === null ? null : (
                                        <ProcedureBatchStatusBadge
                                            status={detail.batchStatus}
                                        />
                                    )}
                                    <ProcedureBatchTimelineBadge
                                        currentProcedureId={detail.id}
                                        entries={toPublicBatchTimelineEntries(
                                            detail.batchProcedures,
                                        )}
                                    />
                                </span>
                                {detail.batchStatus ===
                                    PublicProcedureBatchStatus.Closed && (
                                    <span>{closedOnText}</span>
                                )}
                            </span>
                        }
                    />
                    <NkrFieldValue
                        label={t(labels.concessionName)}
                        value={detail.concessionName}
                    />
                </div>
                {detail.batchClosingDocument === null ? null : (
                    <Button
                        emphasis="secondary"
                        nativeButton={false}
                        render={
                            <a
                                href={buildBatchClosingDocumentDownloadHref(
                                    detail.batchClosingDocument.batchId,
                                )}
                            >
                                <IconDownload />
                                {t(labels.closingDocument)}
                            </a>
                        }
                        size="sm"
                    />
                )}
            </div>
        </PublicProcedureDetailSection>
    );
}
