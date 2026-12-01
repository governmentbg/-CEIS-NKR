"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { CreatePresignedDocumentDownloadUrlResult } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getSignedConcessionTerminationInfoDownloadUrl } from "./get-signed-concession-termination-info-download-url";
import {
    type GetSignedConcessionTerminationInfoDownloadUrlInput,
    getSignedConcessionTerminationInfoDownloadUrlSchema,
} from "./get-signed-concession-termination-info-download-url.validation";

export async function getSignedConcessionTerminationInfoDownloadUrlAction(
    input: GetSignedConcessionTerminationInfoDownloadUrlInput,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getSignedConcessionTerminationInfoDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionTerminationInfo(
            { terminationInfoId: validationResult.value.terminationInfoId },
        );
    if (!authorized.isSuccess) {
        return authorized;
    }

    return await getSignedConcessionTerminationInfoDownloadUrl(
        authorized.value.terminationInfo,
    );
}
