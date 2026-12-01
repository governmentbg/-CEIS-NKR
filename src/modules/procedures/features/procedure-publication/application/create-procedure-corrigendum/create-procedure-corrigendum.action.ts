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
    type CreateProcedureCorrigendumResult,
    createProcedureCorrigendum,
} from "./create-procedure-corrigendum";
import {
    type CreateProcedureCorrigendumInput,
    createProcedureCorrigendumSchema,
} from "./create-procedure-corrigendum.validation";

export async function createProcedureCorrigendumAction(
    input: CreateProcedureCorrigendumInput,
): Promise<Result<CreateProcedureCorrigendumResult>> {
    const validationResult = validateInput({
        schema: createProcedureCorrigendumSchema,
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

    const result = await createProcedureCorrigendum({ procedure });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );
    return result;
}
