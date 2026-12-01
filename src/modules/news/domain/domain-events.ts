import {
    type DomainEventFromDefinition,
    defineDomainEvent,
} from "@/building-blocks/domain/events";

export const NewsArticleThumbnailUpdatedEvent = defineDomainEvent(
    "news.article.thumbnail.updated.v1",
)<{
    readonly newsArticleId: string;
    readonly newThumbnailImageId: string | null;
    readonly oldThumbnailImageId: string | null;
}>();

export type NewsArticleThumbnailUpdatedEvent = DomainEventFromDefinition<
    typeof NewsArticleThumbnailUpdatedEvent
>;
