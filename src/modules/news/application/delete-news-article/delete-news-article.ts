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
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { newsArticleRepository } from "../../infrastructure/news-article-repository";
import type { DeleteNewsArticleInput } from "./delete-news-article.validation";

export async function deleteNewsArticleUseCase({
    id,
}: DeleteNewsArticleInput): Promise<Result> {
    const newsArticle = await newsArticleRepository.findById(id);

    if (!newsArticle) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.news.errors.notFound,
            resource: id,
        });
    }

    const documentIds = await documentService.findIdsByScopeId(newsArticle.id);

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.news,
        operationType: applicationLogOperationType.deleteNewsArticle,
    });

    await executeInTransaction(async () => {
        await newsArticleRepository.delete(newsArticle.id);
        for (const documentId of documentIds) {
            await documentService.deleteById(documentId);
        }
        await writeLog({ newsArticleId: newsArticle.id });
    });

    return success();
}
