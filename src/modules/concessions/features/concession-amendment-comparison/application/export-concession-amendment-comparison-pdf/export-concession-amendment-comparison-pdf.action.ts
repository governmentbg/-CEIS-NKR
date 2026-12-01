"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import {
    type ConcessionAmendmentComparisonPdfExport,
    exportConcessionAmendmentComparisonPdf,
} from "./export-concession-amendment-comparison-pdf";
import {
    type ExportConcessionAmendmentComparisonPdfInput,
    exportConcessionAmendmentComparisonPdfSchema,
} from "./export-concession-amendment-comparison-pdf.validation";

export async function exportConcessionAmendmentComparisonPdfAction(
    input: ExportConcessionAmendmentComparisonPdfInput,
): Promise<Result<ConcessionAmendmentComparisonPdfExport>> {
    const validationResult = validateInput({
        schema: exportConcessionAmendmentComparisonPdfSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await concessionAuthorizationService.canManageConcession(
        validationResult.value.concessionId,
    );

    return exportConcessionAmendmentComparisonPdf(
        validationResult.value.concessionId,
    );
}
