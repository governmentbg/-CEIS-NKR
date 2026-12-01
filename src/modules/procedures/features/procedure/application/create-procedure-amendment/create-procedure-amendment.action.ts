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
import { getProcedure } from "../get-procedure/get-procedure";
import { createProcedureAmendmentUseCase } from "./create-procedure-amendment";
import {
    type CreateProcedureAmendmentInput,
    createProcedureAmendmentSchema,
} from "./create-procedure-amendment.validation";

export async function createProcedureAmendmentAction(
    input: CreateProcedureAmendmentInput,
): Promise<Result<{ amendmentId: string }>> {
    const validationResult = validateInput({
        schema: createProcedureAmendmentSchema,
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

    const result = await createProcedureAmendmentUseCase(procedure);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
    );
    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures`,
    );
    return result;
}
