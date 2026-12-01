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

export type UpdateNewsArticleUseCaseInput = {
    readonly id: string;
    readonly title: string;
    readonly htmlContent: string;
    readonly isPublic: boolean;
    readonly thumbnailImageId: string | null;
    readonly actorUserId: string;
};

export async function updateNewsArticleUseCase(
    input: UpdateNewsArticleUseCaseInput,
): Promise<Result> {
    const newsArticle = await newsArticleRepository.findById(input.id);
    if (!newsArticle) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.news.update.notFound,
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

    const updateContentResult = newsArticle.updateContent(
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
    if (!updateContentResult.isSuccess) {
        return updateContentResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.news,
        operationType: applicationLogOperationType.updateNewsArticle,
    });

    // Locks the row and revalidates the attachment immediately before the
    // write, so the cleanup sweep cannot delete the just-attached document
    // out from under this save: it takes the same row lock before deciding
    // what's unreferenced, so it either runs entirely before this recheck or
    // blocks until this transaction commits.
    const persistResult = await executeInTransaction(async () => {
        await newsArticleRepository.lockContentById(input.id);

        if (input.thumbnailImageId) {
            const revalidateResult = await documentService.validateForAttach({
                documentId: input.thumbnailImageId,
                scopeId: input.id,
            });
            if (!revalidateResult.isSuccess) {
                return revalidateResult;
            }
        }

        await newsArticleRepository.update(newsArticle);
        await queuedDomainEventDispatcher.dispatchMany(
            updateContentResult.value.domainEvents,
        );
        await writeLog({ newsArticleId: newsArticle.id });

        return success();
    });
    if (!persistResult.isSuccess) {
        return persistResult;
    }

    await cleanupUnreferencedNewsArticleDocuments({
        newsArticleId: newsArticle.id,
        htmlContent: newsArticle.htmlContent,
        thumbnailImageId: newsArticle.thumbnailImageId,
    });

    return success();
}
