"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { success } from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import {
    type FolderDeletePreview,
    getFolderDeletePreview,
} from "./get-folder-delete-preview";
import {
    type GetFolderDeletePreviewFormInput,
    getFolderDeletePreviewSchema,
} from "./get-folder-delete-preview.validation";

export async function getFolderDeletePreviewAction(
    input: GetFolderDeletePreviewFormInput,
): Promise<Result<FolderDeletePreview>> {
    const validationResult = validateInput({
        schema: getFolderDeletePreviewSchema,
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

    return success(await getFolderDeletePreview(folder.id));
}
