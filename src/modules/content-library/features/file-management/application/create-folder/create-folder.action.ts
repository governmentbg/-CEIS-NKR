"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { type CreateFolderResult, createFolder } from "./create-folder";
import {
    type CreateFolderFormInput,
    createFolderSchema,
} from "./create-folder.validation";

export async function createFolderAction(
    input: CreateFolderFormInput,
): Promise<Result<CreateFolderResult>> {
    const validationResult = validateInput({
        schema: createFolderSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, name, parentFolderId } =
        validationResult.value;

    const parentFolder = await folderAuthorizationService.canManageParentFolder(
        concedentOrganizationId,
        parentFolderId,
    );

    const result = await createFolder({
        concedentOrganizationId,
        name,
        parentFolder,
        parentFolderId,
    });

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
