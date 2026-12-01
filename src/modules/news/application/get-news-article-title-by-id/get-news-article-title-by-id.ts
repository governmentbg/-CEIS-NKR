import "server-only";

import { cache } from "react";

import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";

// Titles a page from an article's own text. The visibility rule mirrors
// `NewsArticleView`, which the page renders: a draft is nobody's to see, and a
// non-public article is visible only to the admin preview. Without this the
// document title would leak the headline of an article the reader is not
// allowed to open.
export const getNewsArticleTitleById = cache(
    async function getNewsArticleTitleById(
        newsArticleId: string,
        options?: { readonly isPublicView?: boolean },
    ): Promise<string | null> {
        const article =
            await newsArticleReadOnlyRepository.getTitleById(newsArticleId);

        if (
            !article ||
            article.isDraft ||
            (options?.isPublicView && !article.isPublic)
        ) {
            return null;
        }

        return article.title;
    },
);
