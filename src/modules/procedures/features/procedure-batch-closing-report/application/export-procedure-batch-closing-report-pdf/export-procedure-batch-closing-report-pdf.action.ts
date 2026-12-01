"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { closingReportBatchNotFound } from "../closing-report-editability";
import { loadProcedureBatchClosingReportScope } from "../closing-report-source";
import {
    exportProcedureBatchClosingReportPdfUseCase,
    type ProcedureBatchClosingReportPdfExport,
} from "./export-procedure-batch-closing-report-pdf";
import {
    type ExportProcedureBatchClosingReportPdfFormInput,
    exportProcedureBatchClosingReportPdfSchema,
} from "./export-procedure-batch-closing-report-pdf.validation";

export async function exportProcedureBatchClosingReportPdfAction(
    input: ExportProcedureBatchClosingReportPdfFormInput,
): Promise<Result<ProcedureBatchClosingReportPdfExport>> {
    const validationResult = validateInput({
        schema: exportProcedureBatchClosingReportPdfSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    // Authorizes by the file's concedent through the batch view.
    const scope = await loadProcedureBatchClosingReportScope(
        validationResult.value.procedureId,
    );
    if (!scope) {
        return closingReportBatchNotFound();
    }

    return exportProcedureBatchClosingReportPdfUseCase(scope);
}
