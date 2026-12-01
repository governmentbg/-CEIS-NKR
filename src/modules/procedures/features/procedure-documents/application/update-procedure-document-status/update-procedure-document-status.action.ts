"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { updateProcedureDocumentStatus } from "./update-procedure-document-status";
import {
    type UpdateProcedureDocumentStatusFormInput,
    updateProcedureDocumentStatusSchema,
} from "./update-procedure-document-status.validation";

export async function updateProcedureDocumentStatusAction(
    input: UpdateProcedureDocumentStatusFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateProcedureDocumentStatusSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { procedureDocumentId } = validationResult.value;

    const authorizationResult =
        await procedureAuthorizationService.canManageProcedureDocument(
            procedureDocumentId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { procedureDocument, procedure } = authorizationResult.value;

    const result = await updateProcedureDocumentStatus({
        procedure,
        procedureDocument,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/documents`,
    );
    return result;
}
