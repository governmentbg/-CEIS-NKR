import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { NewsArticle } from "../../domain/news-article";
import { newsArticleRepository } from "../../infrastructure/news-article-repository";

export type CreateDraftNewsArticleResult = {
    readonly newsArticleId: string;
};

export async function createDraftNewsArticleUseCase(
    actorUserId: string,
): Promise<Result<CreateDraftNewsArticleResult>> {
    const newsArticle = NewsArticle.createDraft(actorUserId);

    await executeInTransaction(() => newsArticleRepository.create(newsArticle));

    return success({ newsArticleId: newsArticle.id });
}
