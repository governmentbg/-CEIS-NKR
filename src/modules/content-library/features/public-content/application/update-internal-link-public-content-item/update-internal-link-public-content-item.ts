import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { getFileEntry, getFolder } from "../../../file-management";
import type { PublicContentItem } from "../../domain/public-content-item";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentItemRepository } from "../../infrastructure/public-content-item-repository";
import type { UpdateInternalLinkPublicContentItemInput } from "./update-internal-link-public-content-item.validation";

export async function updateInternalLinkPublicContentItemUseCase(
    input: UpdateInternalLinkPublicContentItemInput,
): Promise<Result> {
    const publicContentItem = await publicContentItemRepository.findById(
        input.publicContentItemId,
    );

    if (
        !publicContentItem ||
        (publicContentItem.type !== PublicContentItemType.InternalFolderLink &&
            publicContentItem.type !== PublicContentItemType.InternalFileLink)
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.publicContentItemNotFound,
            resource: input.publicContentItemId,
        });
    }

    const validationResult = await validateTarget(input, publicContentItem);
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result =
        input.targetType === "folder"
            ? publicContentItem.updateInternalLink({
                  name: input.name,
                  isPublic: input.isPublic,
                  folderId: input.targetId,
              })
            : publicContentItem.updateInternalLink({
                  name: input.name,
                  isPublic: input.isPublic,
                  fileEntryId: input.targetId,
              });
    if (!result.isSuccess) {
        return result;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.publicContent,
        operationType: applicationLogOperationType.updatePublicContentItem,
    });

    await executeInTransaction(async () => {
        await publicContentItemRepository.update(publicContentItem);
        await writeLog({
            publicContentItemId: publicContentItem.id,
            type: publicContentItem.type,
            name: publicContentItem.name,
            targetId: input.targetId,
        });
    });

    return success();
}

async function validateTarget(
    input: UpdateInternalLinkPublicContentItemInput,
    publicContentItem: PublicContentItem,
): Promise<Result> {
    if (input.targetType === "folder") {
        const folder = await getFolder(input.targetId);
        if (!folder) {
            return folderNotFoundFailure(input.targetId);
        }
        if (input.targetId !== publicContentItem.folderId && !folder.isPublic) {
            return targetMustBePublicFailure();
        }
        return success();
    }

    const fileEntry = await getFileEntry(input.targetId);
    if (!fileEntry) {
        return fileNotFoundFailure(input.targetId);
    }
    if (
        input.targetId !== publicContentItem.fileEntryId &&
        !fileEntry.isPublic
    ) {
        return targetMustBePublicFailure();
    }
    return success();
}

function folderNotFoundFailure(resource: string): FailureResult {
    return failure({
        kind: failureKind.notFound,
        messageKeyword: str.contentLibrary.errors.folderNotFound,
        resource,
    });
}

function fileNotFoundFailure(resource: string): FailureResult {
    return failure({
        kind: failureKind.notFound,
        messageKeyword: str.contentLibrary.errors.fileNotFound,
        resource,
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
