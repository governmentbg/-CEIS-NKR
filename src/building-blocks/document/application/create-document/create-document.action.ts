"use server";

import { validateInput } from "../../../application/validation";
import type { Result } from "../../../domain/result";
import { authorizationService } from "../../../infrastructure/authorization";
import { executeInTransaction } from "../../../infrastructure/database";
import { documentService } from "../document-service";
import {
    type CreateDocumentActionInput,
    createDocumentSchema,
    invalidDocumentKeyword,
} from "./create-document.validation";

export type CreateDocumentActionResult = {
    readonly documentId: string;
};

export async function createDocumentAction(
    input: CreateDocumentActionInput,
): Promise<Result<CreateDocumentActionResult>> {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();
    const validationResult = validateInput({
        schema: createDocumentSchema,
        input,
        messageKeyword: invalidDocumentKeyword,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await executeInTransaction(() =>
        documentService.createUploadedDocument({
            bucket: validationResult.value.bucket,
            cloudName: validationResult.value.cloudName,
            contentType: validationResult.value.contentType,
            id: validationResult.value.id,
            name: validationResult.value.name,
            ownerId: currentUser.id,
            scopeId: validationResult.value.scopeId ?? null,
            sha256Hash: validationResult.value.sha256Hash,
            size: validationResult.value.size,
            uploadValidation: validationResult.value.uploadValidation,
        }),
    );
}
