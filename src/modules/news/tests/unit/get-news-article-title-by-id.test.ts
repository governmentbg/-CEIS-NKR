import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { getTitleByIdMock } = vi.hoisted(() => ({
    getTitleByIdMock: vi.fn(),
}));

vi.mock("../../infrastructure/news-article-read-only-repository", () => ({
    newsArticleReadOnlyRepository: { getTitleById: getTitleByIdMock },
}));

const { getNewsArticleTitleById } = await import(
    "../../application/get-news-article-title-by-id/get-news-article-title-by-id"
);

const title = "Новини от регистъра";

function article(overrides: { isPublic?: boolean; isDraft?: boolean } = {}) {
    return {
        title,
        isPublic: overrides.isPublic ?? true,
        isDraft: overrides.isDraft ?? false,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getNewsArticleTitleById", () => {
    describe("success", () => {
        it("returns the title of a published article for the public view", async () => {
            // Arrange
            const newsArticleId = createUuid();
            getTitleByIdMock.mockResolvedValue(article());

            // Act
            const result = await getNewsArticleTitleById(newsArticleId, {
                isPublicView: true,
            });

            // Assert
            expect(getTitleByIdMock).toHaveBeenCalledWith(newsArticleId);
            expect(result).toBe(title);
        });

        it("returns the title of a non-public article for the administrative view", async () => {
            // Arrange
            const newsArticleId = createUuid();
            getTitleByIdMock.mockResolvedValue(article({ isPublic: false }));

            // Act
            const result = await getNewsArticleTitleById(newsArticleId);

            // Assert
            expect(result).toBe(title);
        });

        it("returns null for a non-public article in the public view", async () => {
            // Arrange
            const newsArticleId = createUuid();
            getTitleByIdMock.mockResolvedValue(article({ isPublic: false }));

            // Act
            const result = await getNewsArticleTitleById(newsArticleId, {
                isPublicView: true,
            });

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a draft article", async () => {
            // Arrange
            const newsArticleId = createUuid();
            getTitleByIdMock.mockResolvedValue(
                article({ isDraft: true, isPublic: false }),
            );

            // Act
            const result = await getNewsArticleTitleById(newsArticleId);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the article does not exist", async () => {
            // Arrange
            const newsArticleId = createUuid();
            getTitleByIdMock.mockResolvedValue(null);

            // Act
            const result = await getNewsArticleTitleById(newsArticleId, {
                isPublicView: true,
            });

            // Assert
            expect(result).toBeNull();
        });
    });
});
