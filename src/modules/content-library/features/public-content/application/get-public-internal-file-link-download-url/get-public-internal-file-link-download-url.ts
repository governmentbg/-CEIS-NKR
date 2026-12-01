"use server";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { getFileEntry } from "../../../file-management";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";

export type GetPublicInternalFileLinkDownloadUrlResult = {
    readonly url: string;
};

export async function getPublicInternalFileLinkDownloadUrl(
    publicContentItemId: string,
): Promise<Result<GetPublicInternalFileLinkDownloadUrlResult>> {
    const item =
        await publicContentReadOnlyRepository.findById(publicContentItemId);

    if (
        item?.type !== PublicContentItemType.InternalFileLink ||
        !item.fileEntryId
    ) {
        return fileNotFoundFailure();
    }

    const fileEntry = await getFileEntry(item.fileEntryId);
    if (!fileEntry?.isPublic) {
        return fileNotFoundFailure();
    }

    if (!item.isPublic) {
        await publicContentAuthorizationService.requirePublicContentManageAll();
    }

    return await documentService.createPresignedDownloadUrl(
        fileEntry.documentId,
    );
}

function fileNotFoundFailure(): Result<GetPublicInternalFileLinkDownloadUrlResult> {
    return failure({
        kind: failureKind.notFound,
        messageKeyword: str.contentLibrary.errors.fileNotFound,
        resource: "fileEntry",
    });
}
