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
import type { UpdatePublicContentItemVisibilityInput } from "./update-public-content-item-visibility.validation";

export async function updatePublicContentItemVisibilityUseCase({
    publicContentItemId,
    isPublic,
}: UpdatePublicContentItemVisibilityInput): Promise<Result> {
    const publicContentItem =
        await publicContentItemRepository.findById(publicContentItemId);

    if (!publicContentItem) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.publicContentItemNotFound,
            resource: publicContentItemId,
        });
    }

    const result = publicContentItem.setPublic(isPublic);
    if (!result.isSuccess) {
        return result;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.publicContent,
        operationType:
            applicationLogOperationType.updatePublicContentItemVisibility,
    });

    await executeInTransaction(async () => {
        await publicContentItemRepository.update(publicContentItem);
        await writeLog({ publicContentItemId: publicContentItem.id, isPublic });
    });

    return success();
}
