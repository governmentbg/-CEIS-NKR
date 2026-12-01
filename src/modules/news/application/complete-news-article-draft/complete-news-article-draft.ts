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
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import { newsArticleRepository } from "../../infrastructure/news-article-repository";
import { cleanupUnreferencedNewsArticleDocuments } from "../cleanup-unreferenced-news-article-documents";
import { extractNewsArticlePlainText } from "../extract-news-article-plain-text";

export type CompleteNewsArticleDraftUseCaseInput = {
    readonly id: string;
    readonly title: string;
    readonly htmlContent: string;
    readonly isPublic: boolean;
    readonly thumbnailImageId: string | null;
    readonly actorUserId: string;
};

export type CompleteNewsArticleDraftResult = {
    readonly newsArticleId: string;
};

// Finalizes the draft article row that was inserted the moment the create
// form mounted (see create-draft-news-article): there is no separate insert
// path anymore, so this and updateNewsArticleUseCase share the same
// validated NewsArticle.updateContent, which is also what clears the row's
// isDraft flag on its first real save.
export async function completeNewsArticleDraftUseCase(
    input: CompleteNewsArticleDraftUseCaseInput,
): Promise<Result<CompleteNewsArticleDraftResult>> {
    const newsArticle = await newsArticleRepository.findById(input.id);
    if (!newsArticle) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.news.errors.notFound,
            resource: input.id,
        });
    }

    let thumbnailImageUrl: string | null = null;
    if (input.thumbnailImageId) {
        const documentResult = await documentService.validateForAttach({
            documentId: input.thumbnailImageId,
            scopeId: input.id,
        });
        if (!documentResult.isSuccess) {
            return documentResult;
        }
        thumbnailImageUrl = documentService.getPublicDocumentUrl(
            documentResult.value,
        );
    }

    const updateResult = newsArticle.updateContent(
        {
            title: input.title,
            htmlContent: input.htmlContent,
            contentText: extractNewsArticlePlainText(input.htmlContent),
            thumbnailImageId: input.thumbnailImageId,
            thumbnailImageUrl,
            isPublic: input.isPublic,
        },
        input.actorUserId,
    );
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.news,
        operationType: applicationLogOperationType.createNewsArticle,
    });

    await executeInTransaction(async () => {
        await newsArticleRepository.update(newsArticle);
        await queuedDomainEventDispatcher.dispatchMany(
            updateResult.value.domainEvents,
        );
        await writeLog({ newsArticleId: newsArticle.id });
    });

    await cleanupUnreferencedNewsArticleDocuments({
        newsArticleId: newsArticle.id,
        htmlContent: newsArticle.htmlContent,
        thumbnailImageId: newsArticle.thumbnailImageId,
    });

    return success({ newsArticleId: newsArticle.id });
}
