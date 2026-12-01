import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { success } from "@/building-blocks/domain/result";
import { NewsArticleThumbnailUpdatedEvent } from "../../domain/domain-events";

const { findByIdMock, deleteByIdMock } = vi.hoisted(() => ({
    findByIdMock: vi.fn(),
    deleteByIdMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: { deleteById: deleteByIdMock },
}));

vi.mock("../../infrastructure/news-article-repository", () => ({
    newsArticleRepository: { findById: findByIdMock },
}));

const { NewsArticleThumbnailUpdatedDeleteOldImage } = await import(
    "../../application/domain-event-handlers/news-article-thumbnail-updated-delete-old-image"
);

const newsArticleId = createUuid();
const oldThumbnailImageId = createUuid();
const newThumbnailImageId = createUuid();

function thumbnailUpdated(overrides: {
    readonly oldThumbnailImageId: string | null;
    readonly newThumbnailImageId: string | null;
}) {
    return NewsArticleThumbnailUpdatedEvent.create({
        newsArticleId,
        ...overrides,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    deleteByIdMock.mockResolvedValue(success());
});

describe("NewsArticleThumbnailUpdatedDeleteOldImage", () => {
    describe("success", () => {
        it("deletes the replaced thumbnail once the article no longer uses it", async () => {
            // Arrange
            findByIdMock.mockResolvedValue({
                thumbnailImageId: newThumbnailImageId,
            });

            // Act
            await NewsArticleThumbnailUpdatedDeleteOldImage.handle(
                thumbnailUpdated({
                    oldThumbnailImageId,
                    newThumbnailImageId,
                }),
            );

            // Assert
            expect(findByIdMock).toHaveBeenCalledWith(newsArticleId);
            expect(deleteByIdMock).toHaveBeenCalledWith(oldThumbnailImageId);
        });

        it("deletes the replaced thumbnail when the article no longer exists", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            await NewsArticleThumbnailUpdatedDeleteOldImage.handle(
                thumbnailUpdated({
                    oldThumbnailImageId,
                    newThumbnailImageId,
                }),
            );

            // Assert
            expect(deleteByIdMock).toHaveBeenCalledWith(oldThumbnailImageId);
        });

        it("keeps the old thumbnail when the article still uses it", async () => {
            // Arrange
            findByIdMock.mockResolvedValue({
                thumbnailImageId: oldThumbnailImageId,
            });

            // Act
            await NewsArticleThumbnailUpdatedDeleteOldImage.handle(
                thumbnailUpdated({
                    oldThumbnailImageId,
                    newThumbnailImageId,
                }),
            );

            // Assert
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("does nothing when the article had no previous thumbnail", async () => {
            // Arrange
            const event = thumbnailUpdated({
                oldThumbnailImageId: null,
                newThumbnailImageId,
            });

            // Act
            await NewsArticleThumbnailUpdatedDeleteOldImage.handle(event);

            // Assert
            expect(findByIdMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("does nothing when the thumbnail was not replaced", async () => {
            // Arrange
            const event = thumbnailUpdated({
                oldThumbnailImageId,
                newThumbnailImageId: oldThumbnailImageId,
            });

            // Act
            await NewsArticleThumbnailUpdatedDeleteOldImage.handle(event);

            // Assert
            expect(findByIdMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });
    });
});
