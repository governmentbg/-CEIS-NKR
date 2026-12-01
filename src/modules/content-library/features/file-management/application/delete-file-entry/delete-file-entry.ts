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
import type { FileEntry } from "../../domain/file-entry";
import { fileEntryRepository } from "../../infrastructure/file-entry-repository";

export type DeleteFileEntryUseCaseInput = {
    readonly fileEntry: FileEntry;
};

export async function deleteFileEntry({
    fileEntry,
}: DeleteFileEntryUseCaseInput): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.fileAndFolder,
        operationType: applicationLogOperationType.deleteFileEntry,
    });

    return executeInTransactionForResult(async () => {
        const referenced = await findPublicContentReferencedIds({
            folderIds: [],
            fileEntryIds: [fileEntry.id],
        });
        if (referenced.fileEntryIds.length > 0) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors
                        .itemOrContentsReferencedByPublicContent,
            });
        }

        await fileEntryRepository.deleteManyByIds([fileEntry.id]);
        await documentService.deleteById(fileEntry.documentId);
        await writeLog({ fileEntryId: fileEntry.id, name: fileEntry.name });

        return success();
    });
}
