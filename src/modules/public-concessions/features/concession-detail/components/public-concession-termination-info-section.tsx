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
import type { PublicConcessionTerminationInfo } from "../infrastructure/models/public-concession-detail-read-models";
import { PublicConcessionDetailSection } from "./public-concession-detail-section";
import { buildConcessionTerminationInfoDocumentDownloadHref } from "./public-concession-download-links";

// The signed termination information of a ЗПБ or ЗУЧК concession: one row with
// the publication date and the signed file. Hidden until one is published.
export function PublicConcessionTerminationInfoSection({
    terminationInfo,
    t,
}: {
    readonly terminationInfo: PublicConcessionTerminationInfo | null;
    readonly t: Translator;
}) {
    const labels = str.concessions.publicDetail.terminationInfo;

    if (!terminationInfo) {
        return null;
    }

    return (
        <PublicConcessionDetailSection
            id="termination-info"
            title={t(labels.title)}
        >
            <NkrTable
                headers={[
                    { key: "document", keyword: labels.document, width: 40 },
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
                <NkrTableRow>
                    <NkrTableCell>{t(labels.title)}</NkrTableCell>
                    <NkrTableCell>
                        {formatDate(terminationInfo.publishedAt)}
                    </NkrTableCell>
                    <NkrTableCell className="text-right">
                        <Button
                            emphasis="tertiary"
                            nativeButton={false}
                            render={
                                <a
                                    href={buildConcessionTerminationInfoDocumentDownloadHref(
                                        terminationInfo.id,
                                    )}
                                >
                                    <IconDownload />
                                    {t(labels.download)}
                                </a>
                            }
                            size="sm"
                        />
                    </NkrTableCell>
                </NkrTableRow>
            </NkrTable>
        </PublicConcessionDetailSection>
    );
}
