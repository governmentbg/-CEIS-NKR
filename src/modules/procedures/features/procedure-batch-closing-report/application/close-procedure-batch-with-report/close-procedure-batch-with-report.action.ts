"use server";

import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import { closingReportBatchNotFound } from "../closing-report-editability";
import { revalidateBatchPages } from "../closing-report-revalidation";
import { loadProcedureBatchClosingReportScope } from "../closing-report-source";
import { closeProcedureBatchWithReportUseCase } from "./close-procedure-batch-with-report";
import {
    type CloseProcedureBatchWithReportFormInput,
    closeProcedureBatchWithReportSchema,
} from "./close-procedure-batch-with-report.validation";

export async function closeProcedureBatchWithReportAction(
    input: CloseProcedureBatchWithReportFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: closeProcedureBatchWithReportSchema,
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

    const result = await closeProcedureBatchWithReportUseCase(scope);
    if (!result.isSuccess) {
        return result;
    }

    revalidateBatchPages(scope.batch, { includeWorkspaces: true });

    return success();
}
