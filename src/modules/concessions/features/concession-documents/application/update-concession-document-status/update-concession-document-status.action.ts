"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { concessionDocumentsPath } from "../concession-documents-path";
import { updateConcessionDocumentStatus } from "./update-concession-document-status";
import {
    type UpdateConcessionDocumentStatusFormInput,
    updateConcessionDocumentStatusSchema,
} from "./update-concession-document-status.validation";

export async function updateConcessionDocumentStatusAction(
    input: UpdateConcessionDocumentStatusFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateConcessionDocumentStatusSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concessionDocumentId } = validationResult.value;

    const authorizationResult =
        await concessionAuthorizationService.canManageConcessionDocument(
            concessionDocumentId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { concessionDocument, concession } = authorizationResult.value;

    const result = await updateConcessionDocumentStatus({
        concession,
        concessionDocument,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(concessionDocumentsPath(concession));
    return result;
}
