import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Folder } from "../../domain/folder";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";
import { folderRepository } from "../../infrastructure/folder-repository";

export type ChangeFolderVisibilityUseCaseInput = {
    readonly folder: Folder;
    readonly isPublic: boolean;
};

export async function changeFolderVisibility({
    folder,
    isPublic,
}: ChangeFolderVisibilityUseCaseInput): Promise<Result> {
    const visibilityResult = folder.setPublic(isPublic);
    if (!visibilityResult.isSuccess) {
        return visibilityResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.changeFolderVisibility,
    });

    if (isPublic) {
        await executeInTransaction(async () => {
            await folderRepository.update(folder);
            await writeLog({ folderId: folder.id, isPublic });
        });
        return success();
    }

    const { folderIds, fileEntryIds } = await collectDescendantIds(folder.id);

    await executeInTransaction(async () => {
        await folderRepository.update(folder);
        await folderRepository.updateVisibilityForIds(folderIds, false);
        await fileEntryRepository.updateVisibilityForIds(fileEntryIds, false);
        await writeLog({
            folderId: folder.id,
            isPublic,
            hiddenFolderCount: folderIds.length,
            hiddenFileEntryCount: fileEntryIds.length,
        });
    });

    return success();
}

async function collectDescendantIds(
    rootFolderId: string,
): Promise<{ folderIds: string[]; fileEntryIds: string[] }> {
    const folderIds: string[] = [];
    const fileEntryIds: string[] = [];
    let currentLevelIds = [rootFolderId];

    while (currentLevelIds.length > 0) {
        const [childFolders, fileEntries] = await Promise.all([
            fileManagementReadOnlyRepository.findFoldersByParentIds(
                currentLevelIds,
            ),
            fileManagementReadOnlyRepository.findFileEntriesByFolderIds(
                currentLevelIds,
            ),
        ]);

        fileEntryIds.push(...fileEntries.map((entry) => entry.id));
        currentLevelIds = childFolders.map((childFolder) => childFolder.id);
        folderIds.push(...currentLevelIds);
    }

    return { folderIds, fileEntryIds };
}
