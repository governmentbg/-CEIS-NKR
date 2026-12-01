import "server-only";

import {
    type ListQueryParams,
    type PaginatedResult,
    runPaginatedQuery,
} from "@/building-blocks/domain/pagination";
import {
    containsInsensitive,
    getDatabaseClient,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import type {
    NewsArticleDetails,
    NewsArticleHeadline,
    NewsArticleListItem,
} from "./models";

// Matches the search term against the title and the plain-text extraction of
// the article's content (see NewsArticle.updateContent), so a search hits
// words in the body even though the stored content is HTML.
function buildNewsArticleSearchWhere(
    search: string,
): Prisma.NewsArticleWhereInput {
    const match = containsInsensitive(search);
    return { OR: [{ title: match }, { contentText: match }] };
}

const newsArticleListItemSelect = {
    id: true,
    title: true,
    contentText: true,
    isPublic: true,
    thumbnailImageUrl: true,
    lastEditedAt: true,
    publishedAt: true,
} satisfies Prisma.NewsArticleSelect;

const newsArticleHeadlineSelect = {
    id: true,
    title: true,
    publishedAt: true,
} satisfies Prisma.NewsArticleSelect;

// contentText can hold a full article body (up to 100k characters), so list
// rows cap it to a short preview instead of shipping the whole thing to the
// page for every card.
const contentPreviewMaxLength = 400;

function toNewsArticleListItem(
    article: Prisma.NewsArticleGetPayload<{
        select: typeof newsArticleListItemSelect;
    }>,
): NewsArticleListItem {
    return {
        ...article,
        contentText: article.contentText.slice(0, contentPreviewMaxLength),
    };
}

export const newsArticleReadOnlyRepository = {
    async findAll(
        query: Pick<ListQueryParams, "page" | "pageSize" | "search">,
    ): Promise<PaginatedResult<NewsArticleListItem>> {
        const where: Prisma.NewsArticleWhereInput = {
            isDraft: false,
            ...(query.search ? buildNewsArticleSearchWhere(query.search) : {}),
        };

        return runPaginatedQuery(query, {
            countMatching: () =>
                getDatabaseClient().newsArticle.count({ where }),
            // Ties on createdAt (e.g. rows stamped within the same
            // millisecond) fall back to id, so paginated pages stay stable
            // across requests instead of shuffling on a tie.
            fetchPage: async (skip, take) => {
                const articles = await getDatabaseClient().newsArticle.findMany(
                    {
                        select: newsArticleListItemSelect,
                        where,
                        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                        skip,
                        take,
                    },
                );
                return articles.map(toNewsArticleListItem);
            },
        });
    },

    async findAllPublic(
        query: Pick<ListQueryParams, "page" | "pageSize" | "search">,
    ): Promise<PaginatedResult<NewsArticleListItem>> {
        const where: Prisma.NewsArticleWhereInput = {
            isPublic: true,
            publishedAt: { not: null },
            ...(query.search ? buildNewsArticleSearchWhere(query.search) : {}),
        };

        return runPaginatedQuery(query, {
            countMatching: () =>
                getDatabaseClient().newsArticle.count({ where }),
            fetchPage: async (skip, take) => {
                const articles = await getDatabaseClient().newsArticle.findMany(
                    {
                        select: newsArticleListItemSelect,
                        where,
                        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
                        skip,
                        take,
                    },
                );
                return articles.map(toNewsArticleListItem);
            },
        });
    },

    async findLatestPublic(
        limit: number,
    ): Promise<readonly NewsArticleHeadline[]> {
        return getDatabaseClient().newsArticle.findMany({
            select: newsArticleHeadlineSelect,
            where: { isPublic: true, publishedAt: { not: null } },
            orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
            take: limit,
        });
    },

    async findDetailsById(
        newsArticleId: string,
    ): Promise<NewsArticleDetails | null> {
        return getDatabaseClient().newsArticle.findUnique({
            select: {
                id: true,
                title: true,
                htmlContent: true,
                isPublic: true,
                isDraft: true,
                thumbnailImageId: true,
                thumbnailImageUrl: true,
                publishedAt: true,
                lastEditedAt: true,
            },
            where: { id: newsArticleId },
        });
    },

    async getIsPublicById(
        newsArticleId: string,
    ): Promise<{ readonly isPublic: boolean } | null> {
        return getDatabaseClient().newsArticle.findUnique({
            select: { isPublic: true },
            where: { id: newsArticleId },
        });
    },

    async getTitleById(newsArticleId: string): Promise<{
        readonly title: string;
        readonly isPublic: boolean;
        readonly isDraft: boolean;
    } | null> {
        return getDatabaseClient().newsArticle.findUnique({
            select: { title: true, isPublic: true, isDraft: true },
            where: { id: newsArticleId },
        });
    },
};
