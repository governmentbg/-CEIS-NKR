"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedure } from "../../../procedure";
import {
    type CreateProcedurePublicationResult,
    createProcedurePublication,
} from "./create-procedure-publication";
import {
    type CreateProcedurePublicationInput,
    createProcedurePublicationSchema,
} from "./create-procedure-publication.validation";

export async function createProcedurePublicationAction(
    input: CreateProcedurePublicationInput,
): Promise<Result<CreateProcedurePublicationResult>> {
    const validationResult = validateInput({
        schema: createProcedurePublicationSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const procedure = await getProcedure(validationResult.value.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(procedure);

    const result = await createProcedurePublication({
        procedure,
        formKey: validationResult.value.formKey,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );
    return result;
}
