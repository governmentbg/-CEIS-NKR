import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";
import { folderRepository } from "../../infrastructure/folder-repository";
import type { CreateFolderInput } from "./create-folder.validation";

export type CreateFolderUseCaseInput = CreateFolderInput & {
    readonly parentFolder: Folder | null;
};

export type CreateFolderResult = {
    readonly folderId: string;
};

export async function createFolder({
    name,
    parentFolder,
    parentFolderId,
}: CreateFolderUseCaseInput): Promise<Result<CreateFolderResult>> {
    const folderResult = Folder.create({
        name,
        parentFolderId,
        type: FolderType.dynamic,
    });

    if (!folderResult.isSuccess) {
        return folderResult;
    }

    const folder = folderResult.value;

    // A child folder must remain reachable by every organization that can
    // already reach its parent, otherwise access inheritance breaks the
    // moment a second organization with access to the parent creates a
    // sibling folder.
    for (const access of parentFolder?.accesses ?? []) {
        const grantResult = folder.grantAccess(
            access.organizationId,
            access.accessGivenBy,
        );
        if (!grantResult.isSuccess) {
            return grantResult;
        }
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.createFolder,
    });

    await executeInTransaction(async () => {
        await folderRepository.create(folder);

        await writeLog({
            folderId: folder.id,
            name: folder.name,
            parentFolderId,
        });
    });

    return success({ folderId: folder.id });
}
