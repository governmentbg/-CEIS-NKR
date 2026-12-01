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
import { isPageBackedPublicContentItemType } from "../../domain/public-content-item-type";
import { contentPageRepository } from "../../infrastructure/content-page-repository";
import { publicContentItemRepository } from "../../infrastructure/public-content-item-repository";
import { cleanupUnreferencedPageDocuments } from "../cleanup-unreferenced-page-documents";
import type { UpdatePagePublicContentItemInput } from "./update-page-public-content-item.validation";

export async function updatePagePublicContentItemUseCase(
    input: UpdatePagePublicContentItemInput,
): Promise<Result> {
    const publicContentItem = await publicContentItemRepository.findById(
        input.publicContentItemId,
    );

    if (
        !publicContentItem ||
        !isPageBackedPublicContentItemType(publicContentItem.type) ||
        !publicContentItem.pageId
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.publicContentItemNotFound,
            resource: input.publicContentItemId,
        });
    }

    const contentPage = await contentPageRepository.findById(
        publicContentItem.pageId,
    );

    if (!contentPage) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.contentLibrary.errors.publicContentItemNotFound,
            resource: input.publicContentItemId,
        });
    }

    const renameResult = publicContentItem.rename(input.name);
    if (!renameResult.isSuccess) {
        return renameResult;
    }

    const visibilityResult = publicContentItem.setPublic(input.isPublic);
    if (!visibilityResult.isSuccess) {
        return visibilityResult;
    }

    const htmlContentResult = contentPage.updateHtmlContent(input.htmlContent);
    if (!htmlContentResult.isSuccess) {
        return htmlContentResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.publicContent,
        operationType: applicationLogOperationType.updatePublicContentItem,
    });

    await executeInTransaction(async () => {
        await publicContentItemRepository.update(publicContentItem);
        await contentPageRepository.update(contentPage);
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

    return success();
}
