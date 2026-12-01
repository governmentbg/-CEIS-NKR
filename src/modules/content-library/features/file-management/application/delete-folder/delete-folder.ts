import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
// Imported by file path rather than the public-content barrel: that feature
// already imports file-management's index, so routing this through
// public-content's index would make the feature dependency graph cyclic.
import { findPublicContentReferencedIds } from "../../../public-content/application/find-public-content-referenced-ids/find-public-content-referenced-ids";
import type { Folder } from "../../domain/folder";
import { concedentRootFoldersRepository } from "../../infrastructure/concedent-root-folders-repository";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";
import { folderRepository } from "../../infrastructure/folder-repository";

export type DeleteFolderUseCaseInput = {
    readonly folder: Folder;
};

export async function deleteFolder({
    folder,
}: DeleteFolderUseCaseInput): Promise<Result> {
    const deleteResult = folder.validateDelete();
    if (!deleteResult.isSuccess) {
        return deleteResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.deleteFolder,
    });

    return executeInTransactionForResult(async () => {
        const { folderIds, fileEntries } = await collectFolderSubtree(
            folder.id,
        );

        const referenced = await findPublicContentReferencedIds({
            folderIds: [folder.id, ...folderIds],
            fileEntryIds: fileEntries.map((fileEntry) => fileEntry.id),
        });
        if (
            referenced.folderIds.length > 0 ||
            referenced.fileEntryIds.length > 0
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors
                        .itemOrContentsReferencedByPublicContent,
            });
        }

        await fileEntryRepository.deleteManyByIds(
            fileEntries.map((fileEntry) => fileEntry.id),
        );
        await concedentRootFoldersRepository.removeFolderEntriesByFolderIds([
            folder.id,
            ...folderIds,
        ]);
        await folderRepository.deleteManyByIds([folder.id, ...folderIds]);

        for (const fileEntry of fileEntries) {
            await documentService.deleteById(fileEntry.documentId);
        }

        await writeLog({
            folderId: folder.id,
            name: folder.name,
            deletedFolderCount: folderIds.length + 1,
            deletedFileEntryCount: fileEntries.length,
        });

        return success();
    });
}

// Each level is locked with FOR UPDATE before its children are read, so a
// concurrent insert underneath blocks on that same row instead of escaping
// the delete.
async function collectFolderSubtree(rootFolderId: string): Promise<{
    readonly folderIds: string[];
    readonly fileEntries: readonly {
        readonly id: string;
        readonly documentId: string;
    }[];
}> {
    const folderIds: string[] = [];
    const fileEntries: { id: string; documentId: string }[] = [];
    let currentLevelIds = [rootFolderId];

    while (currentLevelIds.length > 0) {
        await folderRepository.lockManyByIdsForUpdate(currentLevelIds);

        const [childFolders, entries] = await Promise.all([
            fileManagementReadOnlyRepository.findFoldersByParentIds(
                currentLevelIds,
            ),
            fileManagementReadOnlyRepository.findFileEntriesByFolderIds(
                currentLevelIds,
            ),
        ]);

        fileEntries.push(
            ...entries.map((entry) => ({
                id: entry.id,
                documentId: entry.documentId,
            })),
        );
        currentLevelIds = childFolders.map((childFolder) => childFolder.id);
        folderIds.push(...currentLevelIds);
    }

    return { folderIds, fileEntries };
}
