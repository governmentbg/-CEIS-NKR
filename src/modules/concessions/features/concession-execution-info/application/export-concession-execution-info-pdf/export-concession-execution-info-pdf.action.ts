"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    type PublicationFormPdfExport,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { createConcessionExecutionInfoBindingResolver } from "../concession-execution-info-binding-resolver";
import { concessionExecutionInfoDocumentTitle } from "../concession-execution-info-document-title";
import {
    type ExportConcessionExecutionInfoPdfInput,
    exportConcessionExecutionInfoPdfSchema,
} from "./export-concession-execution-info-pdf.validation";

// The shared export renders an unpublished report on the fly and answers a
// published one with the stored document, so one action serves the preview
// and the download alike.
export async function exportConcessionExecutionInfoPdfAction(
    input: ExportConcessionExecutionInfoPdfInput,
): Promise<Result<PublicationFormPdfExport>> {
    const validationResult = validateInput({
        schema: exportConcessionExecutionInfoPdfSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionExecutionInfo({
            executionInfoId: validationResult.value.executionInfoId,
        });
    if (!authorized.isSuccess) {
        return authorized;
    }

    const { executionInfo, concession } = authorized.value;

    return publicationFormService.exportPdf({
        publicationFormId: executionInfo.publicationFormId,
        ...concessionExecutionInfoDocumentTitle({
            reportingYear: executionInfo.reportingYear,
            concessionName: concession.concessionName,
        }),
        resolver: createConcessionExecutionInfoBindingResolver(
            concession,
            executionInfo,
        ),
    });
}
