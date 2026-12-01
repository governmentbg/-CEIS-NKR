"use server";

import { revalidatePath } from "next/cache";
import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedure } from "../../../procedure";
import {
    type CreateProcedureDocumentResult,
    createProcedureDocument,
} from "./create-procedure-document";
import {
    type CreateProcedureDocumentFormInput,
    createProcedureDocumentSchema,
} from "./create-procedure-document.validation";

export async function createProcedureDocumentAction(
    input: CreateProcedureDocumentFormInput,
): Promise<Result<CreateProcedureDocumentResult>> {
    const validationResult = validateInput({
        schema: createProcedureDocumentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { procedureId, documentId, type, description } =
        validationResult.value;

    const procedure = await getProcedure(procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(procedure);

    const documentResult = await documentService.validateForAttach({
        documentId,
        scopeId: procedureId,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }

    const result = await createProcedureDocument({
        procedure,
        documentId: documentResult.value.id,
        type,
        description,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedureId}/documents`,
    );
    return result;
}
