"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { getFileEntryByDocumentId } from "../../../file-management";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { getPublicContentItemFolderLink } from "../get-public-content-item-folder-link/get-public-content-item-folder-link";
import {
    type GetPublicFolderFileDownloadUrlFormInput,
    getPublicFolderFileDownloadUrlSchema,
} from "./get-public-folder-file-download-url.validation";

export type GetPublicFolderFileDownloadUrlResult = {
    readonly url: string;
};

export async function getPublicFolderFileDownloadUrl(
    input: GetPublicFolderFileDownloadUrlFormInput,
): Promise<Result<GetPublicFolderFileDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getPublicFolderFileDownloadUrlSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { documentId, folderId, publicContentItemId } =
        validationResult.value;

    const [item, fileEntry] = await Promise.all([
        getPublicContentItemFolderLink(publicContentItemId),
        getFileEntryByDocumentId(documentId),
    ]);
    if (!item) {
        return fileNotFoundFailure();
    }

    if (!item.isPublic) {
        await publicContentAuthorizationService.requirePublicContentManageAll();
    }

    if (fileEntry?.parentFolderId !== folderId || !fileEntry.isPublic) {
        return fileNotFoundFailure();
    }

    return await documentService.createPresignedDownloadUrl(documentId);
}

function fileNotFoundFailure(): Result<GetPublicFolderFileDownloadUrlResult> {
    return failure({
        kind: failureKind.notFound,
        messageKeyword: str.contentLibrary.errors.fileNotFound,
        resource: "fileEntry",
    });
}
