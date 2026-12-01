"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { PublicationFormPdfExport } from "@/building-blocks/publication-forms-shared";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { loadPublicationForAction } from "../load-publication-for-action";
import { exportConcessionPublicationPdf } from "./export-concession-publication-pdf";
import {
    type ExportConcessionPublicationPdfInput,
    exportConcessionPublicationPdfSchema,
} from "./export-concession-publication-pdf.validation";

export async function exportConcessionPublicationPdfAction(
    input: ExportConcessionPublicationPdfInput,
): Promise<Result<PublicationFormPdfExport>> {
    const validationResult = validateInput({
        schema: exportConcessionPublicationPdfSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const target = await loadPublicationForAction(
        validationResult.value.concessionPublicationId,
    );
    if (!target) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(target.concession);

    return exportConcessionPublicationPdf(target);
}
