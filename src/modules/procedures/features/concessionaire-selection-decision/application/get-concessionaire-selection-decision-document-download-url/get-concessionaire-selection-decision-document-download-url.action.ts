"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import {
    type GetConcessionaireSelectionDecisionDocumentDownloadUrlResult,
    getConcessionaireSelectionDecisionDocumentDownloadUrl,
} from "./get-concessionaire-selection-decision-document-download-url";
import {
    type GetConcessionaireSelectionDecisionDocumentDownloadUrlFormInput,
    getConcessionaireSelectionDecisionDocumentDownloadUrlSchema,
} from "./get-concessionaire-selection-decision-document-download-url.validation";

export async function getConcessionaireSelectionDecisionDocumentDownloadUrlAction(
    input: GetConcessionaireSelectionDecisionDocumentDownloadUrlFormInput,
): Promise<
    Result<GetConcessionaireSelectionDecisionDocumentDownloadUrlResult>
> {
    const validationResult = validateInput({
        schema: getConcessionaireSelectionDecisionDocumentDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await getConcessionaireSelectionDecisionDocumentDownloadUrl({
        concessionaireSelectionDecisionDocumentId:
            validationResult.value.concessionaireSelectionDecisionDocumentId,
        authorizeManagement: (decision) =>
            procedureAuthorizationService.canManageConcessionaireSelectionDecision(
                decision,
            ),
    });
}
