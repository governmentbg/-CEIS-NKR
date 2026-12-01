"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { deleteFolder } from "./delete-folder";
import {
    type DeleteFolderFormInput,
    deleteFolderSchema,
} from "./delete-folder.validation";

export async function deleteFolderAction(
    input: DeleteFolderFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deleteFolderSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, folderId } = validationResult.value;

    const folder = await folderAuthorizationService.canManageFolderById(
        concedentOrganizationId,
        folderId,
    );

    const result = await deleteFolder({ folder });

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
