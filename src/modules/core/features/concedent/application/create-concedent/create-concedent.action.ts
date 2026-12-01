"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    type CreateConcedentResult,
    createConcedentUseCase,
} from "./create-concedent";
import {
    type CreateConcedentFormInput,
    createConcedentSchema,
} from "./create-concedent.validation";

const requiredPermission = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

export async function createConcedentAction(
    input: CreateConcedentFormInput,
): Promise<Result<CreateConcedentResult>> {
    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const validationResult = validateInput({
        schema: createConcedentSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await createConcedentUseCase({
        ...validationResult.value,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/concedents");

    return success(result.value);
}
