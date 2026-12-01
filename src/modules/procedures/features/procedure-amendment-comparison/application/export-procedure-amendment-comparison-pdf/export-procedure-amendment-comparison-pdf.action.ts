"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import {
    exportProcedureAmendmentComparisonPdf,
    type ProcedureAmendmentComparisonPdfExport,
} from "./export-procedure-amendment-comparison-pdf";
import {
    type ExportProcedureAmendmentComparisonPdfInput,
    exportProcedureAmendmentComparisonPdfSchema,
} from "./export-procedure-amendment-comparison-pdf.validation";

export async function exportProcedureAmendmentComparisonPdfAction(
    input: ExportProcedureAmendmentComparisonPdfInput,
): Promise<Result<ProcedureAmendmentComparisonPdfExport>> {
    const validationResult = validateInput({
        schema: exportProcedureAmendmentComparisonPdfSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await procedureAuthorizationService.canManageProcedure(
        validationResult.value.procedureId,
    );

    return exportProcedureAmendmentComparisonPdf(
        validationResult.value.procedureId,
    );
}
