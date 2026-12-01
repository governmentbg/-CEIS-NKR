"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import {
    type GetComplaintDocumentDownloadUrlResult,
    getComplaintDocumentDownloadUrlUseCase,
} from "./get-complaint-document-download-url";
import {
    type GetComplaintDocumentDownloadUrlFormInput,
    getComplaintDocumentDownloadUrlSchema,
} from "./get-complaint-document-download-url.validation";

export async function getComplaintDocumentDownloadUrlAction(
    input: GetComplaintDocumentDownloadUrlFormInput,
): Promise<Result<GetComplaintDocumentDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getComplaintDocumentDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorizationResult =
        await procedureAuthorizationService.canManageComplaint(
            validationResult.value.procedureComplaintId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    return await getComplaintDocumentDownloadUrlUseCase(
        authorizationResult.value.procedureComplaint,
        validationResult.value,
    );
}
