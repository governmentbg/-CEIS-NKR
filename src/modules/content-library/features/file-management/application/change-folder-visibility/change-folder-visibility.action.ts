"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { changeFolderVisibility } from "./change-folder-visibility";
import {
    type ChangeFolderVisibilityFormInput,
    changeFolderVisibilitySchema,
} from "./change-folder-visibility.validation";

export async function changeFolderVisibilityAction(
    input: ChangeFolderVisibilityFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: changeFolderVisibilitySchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, folderId, isPublic } =
        validationResult.value;

    const folder = await folderAuthorizationService.canManageFolderById(
        concedentOrganizationId,
        folderId,
    );

    const result = await changeFolderVisibility({ folder, isPublic });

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
