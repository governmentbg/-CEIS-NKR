import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { closingReportDocumentFileName } from "../../documents/procedure-batch-closing-report-document-content";
import { emptyClosingReportAnswers } from "../../domain/procedure-batch-closing-report";
import { procedureBatchClosingReportRepository } from "../../infrastructure/procedure-batch-closing-report-repository";
import type { ProcedureBatchClosingReportScope } from "../closing-report-source";
import { renderClosingReportPdf } from "../render-closing-report-pdf";

export interface ProcedureBatchClosingReportPdfExport {
    readonly fileName: string;
    readonly contentBase64: string;
}

// On demand only — the saved answers, complete or not, rendered as the closing
// document would be. Never persisted: closing renders and stores its own copy
// of the submitted report. Any procedure of the file may export it.
export async function exportProcedureBatchClosingReportPdfUseCase(
    scope: ProcedureBatchClosingReportScope,
): Promise<Result<ProcedureBatchClosingReportPdfExport>> {
    if (scope.source === null) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.batchNotClosable,
        });
    }

    const report = await procedureBatchClosingReportRepository.findByBatchId(
        scope.batch.id,
    );
    const buffer = await renderClosingReportPdf(
        scope.source,
        report?.answers ?? emptyClosingReportAnswers,
    );

    return success({
        fileName: closingReportDocumentFileName,
        contentBase64: buffer.toString("base64"),
    });
}
