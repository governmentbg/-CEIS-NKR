"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { OrganizationStatus } from "@/building-blocks/domain/organization-status";
import { type Result, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { updateOrganizationStatusUseCase } from "./update-organization-status";
import { updateOrganizationStatusSchema } from "./update-organization-status.validation";

const requiredPermission = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

export async function updateOrganizationStatusAction(
    organizationId: string,
    status: OrganizationStatus,
): Promise<Result> {
    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const validationResult = validateInput({
        schema: updateOrganizationStatusSchema,
        input: { organizationId, status },
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updateOrganizationStatusUseCase({
        ...validationResult.value,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/concedents");
    return success();
}
