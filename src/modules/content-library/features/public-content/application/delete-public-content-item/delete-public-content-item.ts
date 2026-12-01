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
import { publicContentItemRepository } from "../../infrastructure/public-content-item-repository";
import type { DeletePublicContentItemInput } from "./delete-public-content-item.validation";

export async function deletePublicContentItemUseCase({
    publicContentItemId,
}: DeletePublicContentItemInput): Promise<Result> {
    const publicContentItem =
        await publicContentItemRepository.findById(publicContentItemId);

    if (!publicContentItem) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.publicContentItemNotFound,
            resource: publicContentItemId,
        });
    }

    // Only removes this PublicContentItem row; the referenced entity is
    // never touched here. Internal folder/file links leave the target
    // Folder or FileEntry as-is - it just stops being publicly listed
    // through this entry. An external link has nothing else to clean up.
    // A Page's ContentPage (the FK lives on this row, not the other way
    // round) is merely unlinked; the now-unlinked ContentPage and its
    // documents are removed later by the daily page-document-cleanup
    // worker (sweepPageDocuments), once it is past the grace period.
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.publicContent,
        operationType: applicationLogOperationType.deletePublicContentItem,
    });

    await executeInTransaction(async () => {
        await publicContentItemRepository.delete(publicContentItem.id);
        await writeLog({
            publicContentItemId: publicContentItem.id,
            type: publicContentItem.type,
            name: publicContentItem.name,
        });
    });

    return success();
}
