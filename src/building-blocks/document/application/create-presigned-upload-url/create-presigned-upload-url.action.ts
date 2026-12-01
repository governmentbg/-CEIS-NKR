"use server";

import { validateInput } from "../../../application/validation";
import type { Result } from "../../../domain/result";
import { authorizationService } from "../../../infrastructure/authorization";
import { documentService } from "../document-service";
import {
    type CreatePresignedUploadUrlActionInput,
    type CreatePresignedUploadUrlActionResult,
    createPresignedUploadUrlSchema,
    invalidPresignedUploadUrlKeyword,
} from "./create-presigned-upload-url.validation";

export async function createPresignedUploadUrlAction(
    input: CreatePresignedUploadUrlActionInput,
): Promise<Result<CreatePresignedUploadUrlActionResult>> {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();
    const validationResult = validateInput({
        schema: createPresignedUploadUrlSchema,
        input,
        messageKeyword: invalidPresignedUploadUrlKeyword,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await documentService.createPresignedUploadUrl({
        ...validationResult.value,
        ownerId: currentUser.id,
        scopeId: validationResult.value.scopeId ?? null,
    });
}
