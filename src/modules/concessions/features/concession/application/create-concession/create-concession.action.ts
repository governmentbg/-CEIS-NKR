"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { createConcessionUseCase } from "./create-concession";
import {
    type CreateConcessionFormInput,
    createConcessionSchema,
} from "./create-concession.validation";

export async function createConcessionAction(
    input: CreateConcessionFormInput,
): Promise<Result<{ concessionId: string }>> {
    const validationResult = validateInput({
        schema: createConcessionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const activeOrganization =
        await authorizationService.getRequiredCurrentActiveOrganization();
    await concessionAuthorizationService.canCreateConcession(
        activeOrganization.id,
    );

    const result = await createConcessionUseCase({
        ...validationResult.value,
        concedentOrganizationId: activeOrganization.id,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(`/concedent/${activeOrganization.id}/concessions`);
    return success({ concessionId: result.value.concessionId });
}
