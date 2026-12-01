"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { createProcedureUseCase } from "./create-procedure";
import {
    type CreateProcedureFormInput,
    createProcedureSchema,
} from "./create-procedure.validation";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

export async function createProcedureAction(
    input: CreateProcedureFormInput,
): Promise<Result<{ procedureId: string }>> {
    const activeOrg =
        await authorizationService.getRequiredCurrentActiveOrganization();
    await authorizationService.requirePermissions({
        permissions: requiredPermission,
        organizationId: activeOrg.id,
    });

    const validationResult = validateInput({
        schema: createProcedureSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await createProcedureUseCase({
        ...validationResult.value,
        concedentOrganizationId: activeOrg.id,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(`/concedent/${activeOrg.id}/procedures`);
    return success({ procedureId: result.value.procedureId });
}
