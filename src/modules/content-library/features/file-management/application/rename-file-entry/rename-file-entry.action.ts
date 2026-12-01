"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { renameFileEntry } from "./rename-file-entry";
import {
    type RenameFileEntryFormInput,
    renameFileEntrySchema,
} from "./rename-file-entry.validation";

export async function renameFileEntryAction(
    input: RenameFileEntryFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: renameFileEntrySchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, fileEntryId, name } =
        validationResult.value;

    const fileEntry = await folderAuthorizationService.canManageFileEntryById(
        concedentOrganizationId,
        fileEntryId,
    );

    const result = await renameFileEntry({ fileEntry, name });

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
