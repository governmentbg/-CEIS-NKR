"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { folderAuthorizationService } from "../../folder-authorization-service";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";
import {
    type GetFileDownloadUrlFormInput,
    getFileDownloadUrlSchema,
} from "./get-file-download-url.validation";

export type GetFileDownloadUrlResult = {
    readonly url: string;
};

export async function getFileDownloadUrlAction(
    input: GetFileDownloadUrlFormInput,
): Promise<Result<GetFileDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getFileDownloadUrlSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concedentOrganizationId, fileEntryId } = validationResult.value;

    const fileEntry = await fileEntryRepository.findById(fileEntryId);

    if (!fileEntry) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.fileNotFound,
            resource: "fileEntry",
        });
    }

    if (!fileEntry.isPublic) {
        await folderAuthorizationService.canManageFolderById(
            concedentOrganizationId,
            fileEntry.parentFolderId,
        );
    }

    return await documentService.createPresignedDownloadUrl(
        fileEntry.documentId,
    );
}
