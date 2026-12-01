"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { updateConcedentAsAdminUseCase } from "./update-concedent-as-admin";
import {
    type UpdateConcedentAsAdminFormInput,
    updateConcedentAsAdminSchema,
} from "./update-concedent-as-admin.validation";

const requiredPermission = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

export async function updateConcedentAsAdminAction(
    input: UpdateConcedentAsAdminFormInput,
): Promise<Result> {
    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const validationResult = validateInput({
        schema: updateConcedentAsAdminSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updateConcedentAsAdminUseCase(validationResult.value);

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/concedents");
    revalidatePath(`/admin/concedents/${validationResult.value.concedentId}`);
    revalidatePath(
        `/concedent/${result.value.organizationId}/concedent-profile`,
    );

    return success();
}
