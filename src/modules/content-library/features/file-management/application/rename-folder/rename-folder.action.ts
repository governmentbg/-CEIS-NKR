"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { renameFolder } from "./rename-folder";
import {
    type RenameFolderFormInput,
    renameFolderSchema,
} from "./rename-folder.validation";

export async function renameFolderAction(
    input: RenameFolderFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: renameFolderSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, folderId, name } = validationResult.value;

    const folder = await folderAuthorizationService.canManageFolderById(
        concedentOrganizationId,
        folderId,
    );

    const result = await renameFolder({ folder, name });

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        concedentOrganizationId === null
            ? "/admin/file-management"
            : `/concedent/${concedentOrganizationId}/file-management`,
    );

    return result;
}
