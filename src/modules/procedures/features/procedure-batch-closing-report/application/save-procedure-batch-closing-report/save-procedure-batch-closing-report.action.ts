"use server";

import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import { closingReportBatchNotFound } from "../closing-report-editability";
import { revalidateBatchPages } from "../closing-report-revalidation";
import { loadProcedureBatchClosingReportScope } from "../closing-report-source";
import { saveProcedureBatchClosingReportUseCase } from "./save-procedure-batch-closing-report";
import {
    type SaveProcedureBatchClosingReportFormInput,
    saveProcedureBatchClosingReportSchema,
} from "./save-procedure-batch-closing-report.validation";

export async function saveProcedureBatchClosingReportAction(
    input: SaveProcedureBatchClosingReportFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: saveProcedureBatchClosingReportSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { procedureId, ...answers } = validationResult.value;

    // Authorizes by the file's concedent through the batch view.
    const scope = await loadProcedureBatchClosingReportScope(procedureId);
    if (!scope) {
        return closingReportBatchNotFound();
    }

    const result = await saveProcedureBatchClosingReportUseCase({
        scope,
        answers,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidateBatchPages(scope.batch);

    return success();
}
