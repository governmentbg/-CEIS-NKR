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
import { suspendProcedureUseCase } from "./suspend-procedure";
import {
    type SuspendProcedureFormInput,
    suspendProcedureSchema,
} from "./suspend-procedure.validation";

export async function suspendProcedureAction(
    input: SuspendProcedureFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: suspendProcedureSchema,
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

    const result = await suspendProcedureUseCase(procedure);
    if (!result.isSuccess) {
        return result;
    }

    const proceduresPath = `/concedent/${procedure.concedentOrganizationId}/procedures`;
    // "layout" because the status badge and the step navigation read the
    // procedure status the suspension changes.
    revalidatePath(`${proceduresPath}/${procedure.id}`, "layout");
    revalidatePath(`${proceduresPath}/${procedure.id}/management`);
    revalidatePath(proceduresPath);

    return result;
}
