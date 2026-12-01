import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableRow,
} from "@/components/common/nkr-table";
import { Button } from "@/components/ui/button";
import type { PublicSignedDecision } from "../infrastructure/models/public-procedure-detail-read-models";
import { signedDecisionKeyword } from "./public-procedure-detail-labels";
import { PublicProcedureDetailSection } from "./public-procedure-detail-section";
import { buildSignedDecisionDownloadHref } from "./public-procedure-download-links";

export function PublicProcedureSignedDecisionsSection({
    decisions,
    t,
}: {
    readonly decisions: readonly PublicSignedDecision[];
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.signedDecisions;

    return (
        <PublicProcedureDetailSection
            id="signed-decisions"
            title={t(labels.title)}
        >
            <NkrTable
                headers={[
                    { key: "kind", keyword: labels.kind, width: 50 },
                    { key: "number", keyword: labels.number, width: 20 },
                    { key: "date", keyword: labels.date, width: 20 },
                    {
                        align: "right",
                        key: "download",
                        keyword: labels.download,
                        width: 10,
                    },
                ]}
            >
                {decisions.length === 0 ? (
                    <NkrTableEmpty colSpan={4} keyword={labels.empty} />
                ) : (
                    decisions.map((decision) => (
                        <NkrTableRow key={`${decision.kind}-${decision.id}`}>
                            <NkrTableCell>
                                {t(signedDecisionKeyword(decision))}
                            </NkrTableCell>
                            <NkrTableCell>
                                {decision.decisionNumber ?? "—"}
                            </NkrTableCell>
                            <NkrTableCell>
                                {decision.decisionDate
                                    ? formatDate(decision.decisionDate)
                                    : "—"}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                <Button
                                    emphasis="tertiary"
                                    nativeButton={false}
                                    render={
                                        <a
                                            href={buildSignedDecisionDownloadHref(
                                                decision.kind,
                                                decision.id,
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
                    ))
                )}
            </NkrTable>
        </PublicProcedureDetailSection>
    );
}
