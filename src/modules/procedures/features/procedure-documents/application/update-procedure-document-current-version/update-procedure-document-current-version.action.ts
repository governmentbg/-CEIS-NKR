"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { updateProcedureDocumentCurrentVersion } from "./update-procedure-document-current-version";
import {
    type UpdateProcedureDocumentCurrentVersionFormInput,
    updateProcedureDocumentCurrentVersionSchema,
} from "./update-procedure-document-current-version.validation";

export async function updateProcedureDocumentCurrentVersionAction(
    input: UpdateProcedureDocumentCurrentVersionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateProcedureDocumentCurrentVersionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { procedureDocumentId, documentId } = validationResult.value;

    const authorizationResult =
        await procedureAuthorizationService.canManageProcedureDocument(
            procedureDocumentId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { procedureDocument, procedure } = authorizationResult.value;

    const documentResult = await documentService.validateForAttach({
        documentId,
        scopeId: procedure.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }

    const result = await updateProcedureDocumentCurrentVersion({
        procedure,
        procedureDocument,
        documentId: documentResult.value.id,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/documents`,
    );
    return result;
}
