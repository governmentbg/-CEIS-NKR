import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { FileEntry } from "../../domain/file-entry";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";

export type CreateFileEntryUseCaseInput = {
    readonly documentId: string;
    readonly name: string;
    readonly parentFolderId: string;
};

export type CreateFileEntryResult = {
    readonly fileEntryId: string;
};

export async function createFileEntry({
    documentId,
    name,
    parentFolderId,
}: CreateFileEntryUseCaseInput): Promise<Result<CreateFileEntryResult>> {
    const fileEntryResult = FileEntry.create({
        documentId,
        name,
        parentFolderId,
    });

    if (!fileEntryResult.isSuccess) {
        return fileEntryResult;
    }

    const fileEntry = fileEntryResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.createFileEntry,
    });

    await executeInTransaction(async () => {
        await fileEntryRepository.create(fileEntry);
        await writeLog({
            fileEntryId: fileEntry.id,
            name: fileEntry.name,
            parentFolderId: fileEntry.parentFolderId,
        });
    });

    return success({ fileEntryId: fileEntry.id });
}
