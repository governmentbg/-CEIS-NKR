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
import { deleteProcedure } from "./delete-procedure";
import {
    type DeleteProcedureFormInput,
    deleteProcedureSchema,
} from "./delete-procedure.validation";

export async function deleteProcedureAction(
    input: DeleteProcedureFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deleteProcedureSchema,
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

    const result = await deleteProcedure(procedure);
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
