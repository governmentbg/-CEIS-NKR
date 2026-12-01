import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { NewsArticle } from "../domain/news-article";

export const newsArticleRepository = {
    async create(newsArticle: NewsArticle): Promise<void> {
        await getDatabaseClient().newsArticle.create({
            data: {
                id: newsArticle.id,
                title: newsArticle.title,
                isPublic: newsArticle.isPublic,
                isDraft: newsArticle.isDraft,
                htmlContent: newsArticle.htmlContent,
                contentText: newsArticle.contentText,
                thumbnailImageUrl: newsArticle.thumbnailImageUrl,
                thumbnailImageId: newsArticle.thumbnailImageId,
                publishedAt: newsArticle.publishedAt,
                publishedByUserId: newsArticle.publishedByUserId,
                lastEditedAt: newsArticle.lastEditedAt,
                lastEditedByUserId: newsArticle.lastEditedByUserId,
            } satisfies OmitAuditFields<Prisma.NewsArticleUncheckedCreateInput> as Prisma.NewsArticleUncheckedCreateInput,
        });
    },

    async update(newsArticle: NewsArticle): Promise<void> {
        await getDatabaseClient().newsArticle.update({
            data: {
                title: newsArticle.title,
                isPublic: newsArticle.isPublic,
                isDraft: newsArticle.isDraft,
                htmlContent: newsArticle.htmlContent,
                contentText: newsArticle.contentText,
                thumbnailImageUrl: newsArticle.thumbnailImageUrl,
                thumbnailImageId: newsArticle.thumbnailImageId,
                publishedAt: newsArticle.publishedAt,
                publishedByUserId: newsArticle.publishedByUserId,
                lastEditedAt: newsArticle.lastEditedAt,
                lastEditedByUserId: newsArticle.lastEditedByUserId,
            },
            where: { id: newsArticle.id },
        });
    },

    async findById(newsArticleId: string): Promise<NewsArticle | null> {
        const row = await getDatabaseClient().newsArticle.findUnique({
            where: { id: newsArticleId },
        });

        return row ? new NewsArticle(row) : null;
    },

    async findDraftsOlderThan(cutoff: Date): Promise<NewsArticle[]> {
        const rows = await getDatabaseClient().newsArticle.findMany({
            where: { isDraft: true, createdAt: { lt: cutoff } },
        });

        return rows.map((row) => new NewsArticle(row));
    },

    async findAllPublished(): Promise<NewsArticle[]> {
        const rows = await getDatabaseClient().newsArticle.findMany({
            where: { isDraft: false },
        });

        return rows.map((row) => new NewsArticle(row));
    },

    // Deletes the row only if it is still a draft at the moment of the
    // write, so an article that gets saved for real after the caller's
    // earlier read cannot be deleted out from under that save.
    async deleteIfStillDraft(newsArticleId: string): Promise<boolean> {
        const { count } = await getDatabaseClient().newsArticle.deleteMany({
            where: { id: newsArticleId, isDraft: true },
        });

        return count > 0;
    },

    // Locks the row for the rest of the caller's transaction, so a
    // concurrent save cannot commit new document references while that
    // transaction is deciding what's still safe to delete. Returns null if
    // the article no longer exists.
    async lockContentById(newsArticleId: string): Promise<{
        readonly htmlContent: string;
        readonly thumbnailImageId: string | null;
    } | null> {
        const rows = await getDatabaseClient().$queryRaw<
            { htmlContent: string; thumbnailImageId: string | null }[]
        >`SELECT "htmlContent", "thumbnailImageId" FROM "news_article" WHERE "id" = ${newsArticleId}::uuid FOR UPDATE`;

        return rows[0] ?? null;
    },

    async delete(newsArticleId: string): Promise<void> {
        await getDatabaseClient().newsArticle.delete({
            where: { id: newsArticleId },
        });
    },
};
