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
import { newsArticleRepository } from "../../infrastructure/news-article-repository";
import type { ChangeNewsArticleVisibilityInput } from "./change-news-article-visibility.validation";

export async function changeNewsArticleVisibilityUseCase({
    id,
    isPublic,
    actorUserId,
}: ChangeNewsArticleVisibilityInput & {
    readonly actorUserId: string;
}): Promise<Result> {
    const newsArticle = await newsArticleRepository.findById(id);

    if (!newsArticle) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.news.errors.notFound,
            resource: id,
        });
    }

    const setPublicResult = newsArticle.setPublic(isPublic, actorUserId);
    if (!setPublicResult.isSuccess) {
        return setPublicResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.news,
        operationType: applicationLogOperationType.changeNewsArticleVisibility,
    });

    await executeInTransaction(async () => {
        await newsArticleRepository.update(newsArticle);
        await writeLog({ newsArticleId: newsArticle.id, isPublic });
    });

    return success();
}
