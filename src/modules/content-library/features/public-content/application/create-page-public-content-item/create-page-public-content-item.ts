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
import { PublicContentItem } from "../../domain/public-content-item";
import { contentPageRepository } from "../../infrastructure/content-page-repository";
import { publicContentItemRepository } from "../../infrastructure/public-content-item-repository";
import { cleanupUnreferencedPageDocuments } from "../cleanup-unreferenced-page-documents";
import type { CreatePagePublicContentItemInput } from "./create-page-public-content-item.validation";

export type CreatePagePublicContentItemResult = {
    readonly publicContentItemId: string;
};

export async function createPagePublicContentItemUseCase(
    input: CreatePagePublicContentItemInput,
): Promise<Result<CreatePagePublicContentItemResult>> {
    const contentPage = await contentPageRepository.findById(input.pageId);

    if (!contentPage) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.publicContentItemNotFound,
            resource: input.pageId,
        });
    }

    const updateResult = contentPage.updateHtmlContent(input.htmlContent);
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    const publicContentItemResult = PublicContentItem.create({
        type: input.type,
        name: input.name,
        isPublic: input.isPublic,
        pageId: contentPage.id,
    });
    if (!publicContentItemResult.isSuccess) {
        return publicContentItemResult;
    }
    const publicContentItem = publicContentItemResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.publicContent,
        operationType: applicationLogOperationType.createPublicContentItem,
    });

    await executeInTransaction(async () => {
        await contentPageRepository.update(contentPage);
        await publicContentItemRepository.create(publicContentItem);
        await writeLog({
            publicContentItemId: publicContentItem.id,
            type: publicContentItem.type,
            name: publicContentItem.name,
            pageId: contentPage.id,
        });
    });

    await cleanupUnreferencedPageDocuments({
        pageId: contentPage.id,
        htmlContent: contentPage.htmlContent,
    });

    return success({ publicContentItemId: publicContentItem.id });
}
