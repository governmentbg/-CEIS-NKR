"use client";

import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import { useTranslator } from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import type { ProcedureComplaintDecisionView } from "../application/get-procedure-complaint-view/get-procedure-complaint-view";
import { complaintDocumentField } from "../domain/complaint-document";
import {
    complaintDecisionTypeKeywords,
    complaintReviewBodyKeywords,
} from "./complaint-labels";
import { useComplaintDocumentDownload } from "./use-complaint-document-download";

// A saved decision or ruling, read-only: it is frozen once saved.
export function ProcedureComplaintDecisionCard({
    decision,
    procedureComplaintId,
}: {
    readonly decision: ProcedureComplaintDecisionView;
    readonly procedureComplaintId: string;
}) {
    const t = useTranslator();
    const { isDownloading, download } =
        useComplaintDocumentDownload(procedureComplaintId);
    const labels = complaintDecisionTypeKeywords[decision.type];

    return (
        <section className="grid gap-4 rounded-lg border border-blacks-200 p-6">
            <h2 className="font-bold text-blue-900">
                {t(labels.title, {
                    number: decision.decisionNumber,
                    date: formatDate(decision.decisionDate),
                })}
            </h2>

            <div className="grid gap-1">
                <span className="text-sm font-bold text-blue-900">
                    {t(labels.fields.reviewBody)}
                </span>
                <span className="text-sm">
                    {t(complaintReviewBodyKeywords[decision.reviewBody])}
                </span>
            </div>

            <div className="grid min-w-0 content-start gap-2">
                <span className="text-sm font-bold text-blue-900">
                    {t(labels.fields.document)}
                </span>
                <span className="truncate text-sm">
                    {decision.document.documentName}
                </span>
                <div>
                    <Button
                        color="blue"
                        disabled={isDownloading}
                        emphasis="tertiary"
                        onClick={() =>
                            download(
                                complaintDocumentField.decision,
                                decision.document.documentId,
                            )
                        }
                        size="sm"
                        type="button"
                    >
                        <IconDownload />
                        {t(labels.download)}
                    </Button>
                </div>
            </div>
        </section>
    );
}
