import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import {
    ProcedureBatchClosingDocument,
    ProcedureBatchStatus,
} from "../../procedure";
import { getProcedureBatchClosingReportView } from "../application/get-procedure-batch-closing-report-view/get-procedure-batch-closing-report-view";
import { ProcedureBatchClosingReportForm } from "./procedure-batch-closing-report-form";

// The closing part of a procedure's "Партида" page. A closed file offers its
// closing document — the submitted report, or the upload a file closed before
// the report existed was given. An open file whose procedures have all ended
// shows the report: editable on the latest procedure's page, read-only with a
// link there on the others.
export async function ProcedureBatchClosingReportSection({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const [view, t] = await Promise.all([
        getProcedureBatchClosingReportView(procedureId),
        getTranslator(),
    ]);

    if (!view) {
        return null;
    }

    const { batch, report } = view;
    const proceduresPath = `/concedent/${organizationId}/procedures`;

    const isClosed = batch.status === ProcedureBatchStatus.Closed;
    const closingDocument = isClosed ? (
        <NkrMessage
            description={
                report === null
                    ? undefined
                    : str.procedures.batch.closedNoticeDescription
            }
            title={str.procedures.batch.closedNoticeTitle}
            variant="info"
        >
            {batch.closingDocument === null ? null : (
                <ProcedureBatchClosingDocument
                    downloadUrl={`${proceduresPath}/${procedureId}/batch/closing-document/download`}
                />
            )}
        </NkrMessage>
    ) : null;

    if (isClosed && report === null) {
        return closingDocument;
    }

    if (report === null) {
        return (
            <NkrMessage
                description={str.procedures.batch.notClosableHint}
                variant="info"
            />
        );
    }

    return (
        <div className="grid gap-6">
            {closingDocument}
            {!isClosed && !report.isEditable && (
                <NkrMessage
                    description={
                        str.procedures.batch.closingReport.readOnlyHint
                    }
                    variant="info"
                >
                    <p>
                        <Link
                            href={`${proceduresPath}/${report.latestProcedureId}/batch`}
                        >
                            {t(
                                str.procedures.batch.closingReport
                                    .openLatestProcedure,
                            )}
                        </Link>
                    </p>
                </NkrMessage>
            )}
            <ProcedureBatchClosingReportForm
                answers={report.answers}
                context={report.context}
                isClosed={isClosed}
                isEditable={report.isEditable}
                procedureId={procedureId}
            />
        </div>
    );
}
