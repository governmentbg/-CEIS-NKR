import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { documentService } from "@/building-blocks/document";
import {
    type NewsArticleThumbnailUpdatedEvent,
    NewsArticleThumbnailUpdatedEvent as NewsArticleThumbnailUpdatedEventDefinition,
} from "../../domain/domain-events";
import { newsArticleRepository } from "../../infrastructure/news-article-repository";

export const NewsArticleThumbnailUpdatedDeleteOldImage = {
    eventType: NewsArticleThumbnailUpdatedEventDefinition.type,
    name: "news.article-thumbnail-updated-delete-old-image",
    async handle(event: NewsArticleThumbnailUpdatedEvent): Promise<void> {
        const { newsArticleId, newThumbnailImageId, oldThumbnailImageId } =
            event.payload;

        if (
            !oldThumbnailImageId ||
            oldThumbnailImageId === newThumbnailImageId
        ) {
            return;
        }

        const newsArticle = await newsArticleRepository.findById(newsArticleId);

        if (newsArticle?.thumbnailImageId === oldThumbnailImageId) {
            return;
        }

        await documentService.deleteById(oldThumbnailImageId);
    },
} satisfies DomainEventHandler<NewsArticleThumbnailUpdatedEvent>;
