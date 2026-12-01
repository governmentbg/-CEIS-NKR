"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { PublicationFormPdfExport } from "@/building-blocks/publication-forms-shared";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { loadPublicationForAction } from "../load-publication-for-action";
import { exportProcedurePublicationPdf } from "./export-procedure-publication-pdf";
import {
    type ExportProcedurePublicationPdfInput,
    exportProcedurePublicationPdfSchema,
} from "./export-procedure-publication-pdf.validation";

export async function exportProcedurePublicationPdfAction(
    input: ExportProcedurePublicationPdfInput,
): Promise<Result<PublicationFormPdfExport>> {
    const validationResult = validateInput({
        schema: exportProcedurePublicationPdfSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const target = await loadPublicationForAction(
        validationResult.value.procedurePublicationId,
    );
    if (!target) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(target.procedure);

    return exportProcedurePublicationPdf(
        target,
        validationResult.value.variant,
    );
}
