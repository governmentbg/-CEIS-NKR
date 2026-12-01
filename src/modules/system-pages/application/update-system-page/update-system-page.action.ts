"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { systemPagePublicPathByType } from "../../domain/system-page-public-path";
import { updateSystemPageUseCase } from "./update-system-page";
import {
    type UpdateSystemPageFormInput,
    updateSystemPageSchema,
} from "./update-system-page.validation";

const requiredPermission = {
    systemPages: [authorizationPermissions.systemPages.manageAll],
} as const;

export async function updateSystemPageAction(
    input: UpdateSystemPageFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateSystemPageSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const { type } = validationResult.value;

    const result = await updateSystemPageUseCase(validationResult.value);

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/system-pages");
    revalidatePath(`/admin/system-pages/${type}`);
    revalidatePath(systemPagePublicPathByType[type]);

    return result;
}
