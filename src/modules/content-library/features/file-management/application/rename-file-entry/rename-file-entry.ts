import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { documentService } from "@/building-blocks/document";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { FileEntry } from "../../domain/file-entry";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";

export type RenameFileEntryUseCaseInput = {
    readonly fileEntry: FileEntry;
    readonly name: string;
};

export async function renameFileEntry({
    fileEntry,
    name,
}: RenameFileEntryUseCaseInput): Promise<Result> {
    const renameResult = fileEntry.rename(name);
    if (!renameResult.isSuccess) {
        return renameResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.renameFileEntry,
    });

    return await executeInTransaction(async () => {
        await fileEntryRepository.update(fileEntry);

        const documentRenameResult = await documentService.rename(
            fileEntry.documentId,
            name,
        );

        if (!documentRenameResult.isSuccess) {
            return documentRenameResult;
        }

        await writeLog({ fileEntryId: fileEntry.id, name: fileEntry.name });

        return success();
    });
}
