"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { updateFolderAccess } from "./update-folder-access";
import {
    type UpdateFolderAccessFormInput,
    updateFolderAccessSchema,
} from "./update-folder-access.validation";

export async function updateFolderAccessAction(
    input: UpdateFolderAccessFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateFolderAccessSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { folderId, organizationIds } = validationResult.value;

    // Managing folder access is a system-admin-only capability: passing a
    // fixed `null` (not a client-supplied concedentOrganizationId) forces the
    // authorization check down the manageAll branch, which only the
    // systemModerator role (SystemAdmin organizations only) is ever granted.
    const folder = await folderAuthorizationService.canManageFolderById(
        null,
        folderId,
    );

    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    const result = await updateFolderAccess({
        folder,
        organizationIds,
        accessGivenBy: currentUser.id,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/file-management");

    return result;
}
