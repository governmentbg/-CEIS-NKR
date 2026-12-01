import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    NkrTable,
    NkrTableCell,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { Button } from "@/components/ui/button";
import type { PublicConcessionExecutionInfo } from "../infrastructure/models/public-concession-detail-read-models";
import { PublicConcessionDetailSection } from "./public-concession-detail-section";
import { buildConcessionExecutionInfoDocumentDownloadHref } from "./public-concession-download-links";

/**
 * The yearly execution information published for a concession, newest year
 * first. Only the PDF is public — no published form has an HTML view — so a
 * row is the year, the date and the download. Two reports for one year are
 * both listed: a correction is a new report and neither is withdrawn. Hidden
 * until at least one report is published.
 */
export function PublicConcessionExecutionInfoSection({
    executionInfos,
    t,
}: {
    readonly executionInfos: readonly PublicConcessionExecutionInfo[];
    readonly t: Translator;
}) {
    const labels = str.concessions.publicDetail.executionInfo;

    if (executionInfos.length === 0) {
        return null;
    }

    return (
        <PublicConcessionDetailSection
            id="execution-info"
            title={t(labels.title)}
        >
            <NkrTable
                headers={[
                    {
                        key: "reportingYear",
                        keyword: labels.reportingYear,
                        width: 40,
                    },
                    {
                        key: "publishedAt",
                        keyword: labels.publishedAt,
                        width: 30,
                    },
                    {
                        align: "right",
                        key: "download",
                        keyword: labels.download,
                        width: 30,
                    },
                ]}
            >
                {executionInfos.map((executionInfo) => (
                    <NkrTableRow key={executionInfo.id}>
                        <NkrTableCell>
                            {executionInfo.reportingYear}
                        </NkrTableCell>
                        <NkrTableCell>
                            {formatDate(executionInfo.publishedAt)}
                        </NkrTableCell>
                        {/* The document is generated after the report publishes,
                            so a freshly published one is listed without it. */}
                        <NkrTableCell className="text-right">
                            {executionInfo.hasDocument ? (
                                <Button
                                    emphasis="tertiary"
                                    nativeButton={false}
                                    render={
                                        <a
                                            href={buildConcessionExecutionInfoDocumentDownloadHref(
                                                executionInfo.id,
                                            )}
                                        >
                                            <IconDownload />
                                            {t(labels.download)}
                                        </a>
                                    }
                                    size="sm"
                                />
                            ) : (
                                "—"
                            )}
                        </NkrTableCell>
                    </NkrTableRow>
                ))}
            </NkrTable>
        </PublicConcessionDetailSection>
    );
}
