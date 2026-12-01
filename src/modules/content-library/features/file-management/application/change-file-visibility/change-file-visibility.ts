import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { FileEntry } from "../../domain/file-entry";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";
import { folderRepository } from "../../infrastructure/folder-repository";

export type ChangeFileVisibilityUseCaseInput = {
    readonly fileEntry: FileEntry;
    readonly isPublic: boolean;
};

export async function changeFileVisibility({
    fileEntry,
    isPublic,
}: ChangeFileVisibilityUseCaseInput): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.changeFileVisibility,
    });

    return executeInTransaction(async () => {
        if (isPublic) {
            // Locks the parent folder row for the rest of this transaction so a
            // concurrent changeFolderVisibility call can't flip it private after
            // this check passes but before fileEntry.isPublic is committed, which
            // would otherwise persist a public file under a private folder.
            const isParentFolderPublic =
                await folderRepository.lockPublicStatusById(
                    fileEntry.parentFolderId,
                );
            if (!isParentFolderPublic) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        str.contentLibrary.errors
                            .fileVisibilityRequiresPublicParentFolder,
                });
            }
        }

        const visibilityResult = fileEntry.setPublic(isPublic);
        if (!visibilityResult.isSuccess) {
            return visibilityResult;
        }

        await fileEntryRepository.update(fileEntry);
        await writeLog({ fileEntryId: fileEntry.id, isPublic });

        return success();
    });
}
