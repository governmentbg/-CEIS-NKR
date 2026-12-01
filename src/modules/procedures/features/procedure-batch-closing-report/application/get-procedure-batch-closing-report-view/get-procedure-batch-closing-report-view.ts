import "server-only";

import {
    ProcedureBatchStatus,
    type ProcedureBatchView,
} from "../../../procedure";
import type { ClosingReportContext } from "../../domain/closing-report-options";
import {
    emptyClosingReportAnswers,
    type ProcedureBatchClosingReportAnswers,
} from "../../domain/procedure-batch-closing-report";
import { procedureBatchClosingReportRepository } from "../../infrastructure/procedure-batch-closing-report-repository";
import { isClosingReportEditable } from "../closing-report-editability";
import {
    getLatestBatchProcedure,
    loadProcedureBatchClosingReportScope,
} from "../closing-report-source";

export type ProcedureBatchClosingReportView = {
    readonly batch: ProcedureBatchView;
    readonly report: {
        readonly answers: ProcedureBatchClosingReportAnswers;
        readonly context: ClosingReportContext;
        readonly isEditable: boolean;
        readonly latestProcedureId: string;
    } | null;
};

// What the closing part of a procedure's "Партида" page shows. The report is
// offered once every procedure of an open file has ended. A closed file keeps
// showing the report it was closed with, read-only; a file closed by an upload
// before the report existed has none. Authorizes through the batch view.
export async function getProcedureBatchClosingReportView(
    procedureId: string,
): Promise<ProcedureBatchClosingReportView | null> {
    const scope = await loadProcedureBatchClosingReportScope(procedureId);
    if (!scope) {
        return null;
    }

    const latestProcedure = getLatestBatchProcedure(scope.batch);
    if (scope.source === null || latestProcedure === null) {
        return { batch: scope.batch, report: null };
    }

    const report = await procedureBatchClosingReportRepository.findByBatchId(
        scope.batch.id,
    );
    if (scope.batch.status === ProcedureBatchStatus.Closed && report === null) {
        return { batch: scope.batch, report: null };
    }

    return {
        batch: scope.batch,
        report: {
            answers: report?.answers ?? emptyClosingReportAnswers,
            context: scope.source.context,
            isEditable: isClosingReportEditable(scope),
            latestProcedureId: latestProcedure.id,
        },
    };
}
