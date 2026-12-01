"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { changeFileVisibility } from "./change-file-visibility";
import {
    type ChangeFileVisibilityFormInput,
    changeFileVisibilitySchema,
} from "./change-file-visibility.validation";

export async function changeFileVisibilityAction(
    input: ChangeFileVisibilityFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: changeFileVisibilitySchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, fileEntryId, isPublic } =
        validationResult.value;

    const fileEntry = await folderAuthorizationService.canManageFileEntryById(
        concedentOrganizationId,
        fileEntryId,
    );

    const result = await changeFileVisibility({ fileEntry, isPublic });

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
