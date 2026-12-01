import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { Button } from "@/components/ui/button";
import type {
    PublicProcedureComplaint,
    PublicProcedureComplaintDecision,
} from "../infrastructure/models/public-procedure-detail-read-models";
import {
    complaintDecisionTitleKeywords,
    complaintReviewBodyKeywords,
} from "./public-procedure-detail-labels";
import { PublicProcedureDetailSection } from "./public-procedure-detail-section";
import {
    buildComplaintDecisionDownloadHref,
    buildComplaintDocumentDownloadHref,
} from "./public-procedure-download-links";

const labels = str.procedures.publicDetail.complaints;

// One entry per published complaint: its PDF, labelled with the uploaded file
// name, and under it each decision and ruling. The registration data and the
// complainant belong to the private workspace. Rendered only when there is
// something to show.
export function PublicProcedureComplaintsSection({
    complaints,
    t,
}: {
    readonly complaints: readonly PublicProcedureComplaint[];
    readonly t: Translator;
}) {
    return (
        <PublicProcedureDetailSection id="complaints" title={t(labels.title)}>
            <ul className="grid gap-4">
                {complaints.map((complaint) => (
                    <li
                        className="grid gap-3 rounded-lg border border-blacks-200 p-3"
                        key={complaint.id}
                    >
                        <FileDownloadRow
                            fileName={complaint.documentName}
                            href={buildComplaintDocumentDownloadHref(
                                complaint.id,
                            )}
                            t={t}
                        />
                        {complaint.decisions.length > 0 && (
                            <ul className="grid gap-3 border-blacks-200 border-l-2 pl-4">
                                {complaint.decisions.map((decision) => (
                                    <ComplaintDecision
                                        decision={decision}
                                        key={decision.id}
                                        t={t}
                                    />
                                ))}
                            </ul>
                        )}
                    </li>
                ))}
            </ul>
        </PublicProcedureDetailSection>
    );
}

function ComplaintDecision({
    decision,
    t,
}: {
    readonly decision: PublicProcedureComplaintDecision;
    readonly t: Translator;
}) {
    return (
        <li className="grid gap-2">
            <div className="grid gap-1 text-sm">
                <span className="font-bold text-blue-900">
                    {t(complaintDecisionTitleKeywords[decision.type], {
                        number: decision.decisionNumber,
                        date: formatDate(decision.decisionDate),
                    })}
                </span>
                <span>
                    {t(complaintReviewBodyKeywords[decision.reviewBody])}
                </span>
            </div>
            <FileDownloadRow
                fileName={decision.documentName}
                href={buildComplaintDecisionDownloadHref(decision.id)}
                t={t}
            />
        </li>
    );
}

function FileDownloadRow({
    fileName,
    href,
    t,
}: {
    readonly fileName: string;
    readonly href: string;
    readonly t: Translator;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="flex min-w-0 items-center gap-2">
                <FileTypeIcon fileName={fileName} />
                <span className="min-w-0 truncate font-medium text-blue-900 text-sm">
                    {fileName}
                </span>
            </span>
            <Button
                emphasis="secondary"
                nativeButton={false}
                render={
                    <a href={href}>
                        <IconDownload />
                        {t(labels.download)}
                    </a>
                }
                size="sm"
            />
        </div>
    );
}
