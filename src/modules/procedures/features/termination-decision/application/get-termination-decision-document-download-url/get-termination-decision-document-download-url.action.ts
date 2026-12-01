"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import {
    type GetTerminationDecisionDocumentDownloadUrlResult,
    getTerminationDecisionDocumentDownloadUrl,
} from "./get-termination-decision-document-download-url";
import {
    type GetTerminationDecisionDocumentDownloadUrlFormInput,
    getTerminationDecisionDocumentDownloadUrlSchema,
} from "./get-termination-decision-document-download-url.validation";

export async function getTerminationDecisionDocumentDownloadUrlAction(
    input: GetTerminationDecisionDocumentDownloadUrlFormInput,
): Promise<Result<GetTerminationDecisionDocumentDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getTerminationDecisionDocumentDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await getTerminationDecisionDocumentDownloadUrl({
        terminationDecisionDocumentId:
            validationResult.value.terminationDecisionDocumentId,
        authorizeManagement: (terminationDecision) =>
            procedureAuthorizationService.canManageTerminationDecision(
                terminationDecision,
            ),
    });
}
