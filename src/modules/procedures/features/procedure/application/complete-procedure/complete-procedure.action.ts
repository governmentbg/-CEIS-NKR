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
import { completeProcedureUseCase } from "./complete-procedure";
import {
    type CompleteProcedureFormInput,
    completeProcedureSchema,
} from "./complete-procedure.validation";

export async function completeProcedureAction(
    input: CompleteProcedureFormInput,
): Promise<Result<{ procedureId: string }>> {
    const validationResult = validateInput({
        schema: completeProcedureSchema,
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

    const result = await completeProcedureUseCase(procedure);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures`,
    );

    return result;
}
