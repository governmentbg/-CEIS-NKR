"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { deleteFileEntry } from "./delete-file-entry";
import {
    type DeleteFileEntryFormInput,
    deleteFileEntrySchema,
} from "./delete-file-entry.validation";

export async function deleteFileEntryAction(
    input: DeleteFileEntryFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deleteFileEntrySchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, fileEntryId } = validationResult.value;

    const fileEntry = await folderAuthorizationService.canManageFileEntryById(
        concedentOrganizationId,
        fileEntryId,
    );

    const result = await deleteFileEntry({ fileEntry });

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
