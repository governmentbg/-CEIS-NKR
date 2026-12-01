import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { compensateFailedDocumentPersistence } from "../../../../decision-publication-snapshot";
import { closeProcedureBatchUseCase } from "../../../procedure";
import { closingReportDocumentFileName } from "../../documents/procedure-batch-closing-report-document-content";
import { procedureBatchClosingReportRepository } from "../../infrastructure/procedure-batch-closing-report-repository";
import { ensureClosingReportEditable } from "../closing-report-editability";
import type { ProcedureBatchClosingReportScope } from "../closing-report-source";
import { renderClosingReportPdf } from "../render-closing-report-pdf";

// Closing a file is gated on its report: every answer the report asks of the
// file's latest procedure must be given. The report is rendered and stored as
// the file's closing document — the one the public detail page offers once the
// file is closed — and is then submitted together with the close, in one
// transaction. Rendering and the upload run before it; the report row lock and
// its last-updated stamp make sure the stored document is of the report that
// is submitted, not of one a concurrent save has since changed.
export async function closeProcedureBatchWithReportUseCase(
    scope: ProcedureBatchClosingReportScope,
): Promise<Result> {
    const editableResult = ensureClosingReportEditable(scope);
    if (!editableResult.isSuccess) {
        return editableResult;
    }
    const { source } = editableResult.value;

    const report = await procedureBatchClosingReportRepository.findByBatchId(
        scope.batch.id,
    );
    if (!report) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.procedures.errors.closingReportRequired,
        });
    }

    const completenessResult = report.validateCompleteness(source.context);
    if (!completenessResult.isSuccess) {
        return completenessResult;
    }

    const pdfBuffer = await renderClosingReportPdf(source, report.answers);
    const documentResult = await documentService.createGeneratedDocument({
        body: pdfBuffer,
        name: closingReportDocumentFileName,
        contentType: "application/pdf",
        scopeId: scope.batch.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }
    const { documentId } = documentResult.value;

    try {
        const result = await executeInTransactionForResult(async () => {
            const lockedReport =
                await procedureBatchClosingReportRepository.findByBatchIdForUpdate(
                    scope.batch.id,
                );
            if (
                !lockedReport ||
                lockedReport.updatedAt?.getTime() !==
                    report.updatedAt?.getTime()
            ) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword: str.procedures.errors.closingReportChanged,
                });
            }

            const submitResult = lockedReport.submit(source.context);
            if (!submitResult.isSuccess) {
                return submitResult;
            }

            await procedureBatchClosingReportRepository.update(lockedReport);

            return closeProcedureBatchUseCase({
                batchId: scope.batch.id,
                closingDocumentId: documentId,
            });
        });

        if (!result.isSuccess) {
            await compensateFailedDocumentPersistence([documentId]);
        }

        return result;
    } catch (error) {
        await compensateFailedDocumentPersistence([documentId]);
        throw error;
    }
}
