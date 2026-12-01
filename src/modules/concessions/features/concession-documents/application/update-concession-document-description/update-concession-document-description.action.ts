"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { concessionDocumentsPath } from "../concession-documents-path";
import { updateConcessionDocumentDescription } from "./update-concession-document-description";
import {
    type UpdateConcessionDocumentDescriptionFormInput,
    updateConcessionDocumentDescriptionSchema,
} from "./update-concession-document-description.validation";

export async function updateConcessionDocumentDescriptionAction(
    input: UpdateConcessionDocumentDescriptionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateConcessionDocumentDescriptionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concessionDocumentId, description } = validationResult.value;

    const authorizationResult =
        await concessionAuthorizationService.canManageConcessionDocument(
            concessionDocumentId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { concessionDocument, concession } = authorizationResult.value;

    const result = await updateConcessionDocumentDescription({
        concession,
        concessionDocument,
        description,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(concessionDocumentsPath(concession));
    return result;
}
