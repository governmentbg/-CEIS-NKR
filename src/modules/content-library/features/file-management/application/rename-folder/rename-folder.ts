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
import type { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";
import { folderRepository } from "../../infrastructure/folder-repository";

export type RenameFolderUseCaseInput = {
    readonly folder: Folder;
    readonly name: string;
};

export async function renameFolder({
    folder,
    name,
}: RenameFolderUseCaseInput): Promise<Result> {
    if (folder.type === FolderType.system) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.contentLibrary.errors.systemFolderCannotBeRenamed,
        });
    }

    const renameResult = folder.rename(name);
    if (!renameResult.isSuccess) {
        return renameResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.renameFolder,
    });

    await executeInTransaction(async () => {
        await folderRepository.update(folder);
        await writeLog({ folderId: folder.id, name: folder.name });
    });

    return success();
}
