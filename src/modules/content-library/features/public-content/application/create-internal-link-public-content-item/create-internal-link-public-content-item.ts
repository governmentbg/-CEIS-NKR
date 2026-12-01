import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { getFileEntry, getFolder } from "../../../file-management";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import {
    type CreatePublicContentItemResult,
    createPublicContentItemUseCase,
} from "../create-public-content-item/create-public-content-item";
import type { CreateInternalLinkPublicContentItemInput } from "./create-internal-link-public-content-item.validation";

export async function createInternalLinkPublicContentItemUseCase(
    input: CreateInternalLinkPublicContentItemInput,
): Promise<Result<CreatePublicContentItemResult>> {
    if (input.targetType === "folder") {
        const folder = await getFolder(input.targetId);
        if (!folder) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.contentLibrary.errors.folderNotFound,
                resource: input.targetId,
            });
        }
        if (!folder.isPublic) {
            return targetMustBePublicFailure();
        }

        return createPublicContentItemUseCase({
            type: PublicContentItemType.InternalFolderLink,
            name: input.name,
            isPublic: input.isPublic,
            folderId: input.targetId,
        });
    }

    const fileEntry = await getFileEntry(input.targetId);
    if (!fileEntry) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.fileNotFound,
            resource: input.targetId,
        });
    }
    if (!fileEntry.isPublic) {
        return targetMustBePublicFailure();
    }

    return createPublicContentItemUseCase({
        type: PublicContentItemType.InternalFileLink,
        name: input.name,
        isPublic: input.isPublic,
        fileEntryId: input.targetId,
    });
}

function targetMustBePublicFailure(): FailureResult {
    return failure({
        kind: failureKind.validation,
        messageKeyword:
            str.contentLibrary.errors.internalLinkTargetMustBePublic,
        issues: [
            {
                path: ["targetId"],
                messageKeyword:
                    str.contentLibrary.errors.internalLinkTargetMustBePublic,
            },
        ],
    });
}
