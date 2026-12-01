import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    type CreatePublicContentItemInput,
    PublicContentItem,
} from "../../domain/public-content-item";
import { publicContentItemRepository } from "../../infrastructure/public-content-item-repository";

export type CreatePublicContentItemResult = {
    readonly publicContentItemId: string;
};

export async function createPublicContentItemUseCase(
    input: CreatePublicContentItemInput,
): Promise<Result<CreatePublicContentItemResult>> {
    const result = PublicContentItem.create(input);
    if (!result.isSuccess) {
        return result;
    }

    const publicContentItem = result.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.publicContent,
        operationType: applicationLogOperationType.createPublicContentItem,
    });

    await executeInTransaction(async () => {
        await publicContentItemRepository.create(publicContentItem);
        await writeLog({
            publicContentItemId: publicContentItem.id,
            type: publicContentItem.type,
            name: publicContentItem.name,
        });
    });

    return success({ publicContentItemId: publicContentItem.id });
}
