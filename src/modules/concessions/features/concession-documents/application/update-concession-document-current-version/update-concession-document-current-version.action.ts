"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { concessionDocumentsPath } from "../concession-documents-path";
import { updateConcessionDocumentCurrentVersion } from "./update-concession-document-current-version";
import {
    type UpdateConcessionDocumentCurrentVersionFormInput,
    updateConcessionDocumentCurrentVersionSchema,
} from "./update-concession-document-current-version.validation";

export async function updateConcessionDocumentCurrentVersionAction(
    input: UpdateConcessionDocumentCurrentVersionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateConcessionDocumentCurrentVersionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concessionDocumentId, documentId } = validationResult.value;

    const authorizationResult =
        await concessionAuthorizationService.canManageConcessionDocument(
            concessionDocumentId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { concessionDocument, concession } = authorizationResult.value;

    const documentResult = await documentService.validateForAttach({
        documentId,
        scopeId: concession.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }

    const result = await updateConcessionDocumentCurrentVersion({
        concession,
        concessionDocument,
        documentId: documentResult.value.id,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(concessionDocumentsPath(concession));
    return result;
}
