"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { updateProcedureDocumentDescription } from "./update-procedure-document-description";
import {
    type UpdateProcedureDocumentDescriptionFormInput,
    updateProcedureDocumentDescriptionSchema,
} from "./update-procedure-document-description.validation";

export async function updateProcedureDocumentDescriptionAction(
    input: UpdateProcedureDocumentDescriptionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateProcedureDocumentDescriptionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { procedureDocumentId, description } = validationResult.value;

    const authorizationResult =
        await procedureAuthorizationService.canManageProcedureDocument(
            procedureDocumentId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { procedureDocument, procedure } = authorizationResult.value;

    const result = await updateProcedureDocumentDescription({
        procedure,
        procedureDocument,
        description,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/documents`,
    );
    return result;
}
