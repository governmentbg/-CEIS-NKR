import "server-only";

import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";

export type NewsArticleVisibility = {
    readonly isPublic: boolean;
};

export async function getNewsArticleVisibilityById(
    newsArticleId: string,
): Promise<NewsArticleVisibility | null> {
    return await newsArticleReadOnlyRepository.getIsPublicById(newsArticleId);
}
