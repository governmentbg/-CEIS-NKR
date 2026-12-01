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
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentItemRepository } from "../../infrastructure/public-content-item-repository";
import type { UpdateExternalLinkPublicContentItemInput } from "./update-external-link-public-content-item.validation";

export async function updateExternalLinkPublicContentItemUseCase(
    input: UpdateExternalLinkPublicContentItemInput,
): Promise<Result> {
    const publicContentItem = await publicContentItemRepository.findById(
        input.publicContentItemId,
    );

    if (publicContentItem?.type !== PublicContentItemType.ExternalLink) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.publicContentItemNotFound,
            resource: input.publicContentItemId,
        });
    }

    const result = publicContentItem.updateExternalLink(input);
    if (!result.isSuccess) {
        return result;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.publicContent,
        operationType: applicationLogOperationType.updatePublicContentItem,
    });

    await executeInTransaction(async () => {
        await publicContentItemRepository.update(publicContentItem);
        await writeLog({
            publicContentItemId: publicContentItem.id,
            type: publicContentItem.type,
            name: publicContentItem.name,
        });
    });

    return success();
}
