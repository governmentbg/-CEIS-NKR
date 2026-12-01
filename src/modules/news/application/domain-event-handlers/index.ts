import type { DomainEventHandler } from "@/building-blocks/application/domain-events";
import { NewsArticleThumbnailUpdatedDeleteOldImage } from "./news-article-thumbnail-updated-delete-old-image";

export const newsDomainEventHandlers = [
    NewsArticleThumbnailUpdatedDeleteOldImage,
] satisfies readonly DomainEventHandler[];
