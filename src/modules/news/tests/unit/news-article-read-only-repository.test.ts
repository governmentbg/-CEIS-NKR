import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUniqueMock } = vi.hoisted(() => ({
    findUniqueMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    containsInsensitive: vi.fn(),
    getDatabaseClient: () => ({
        newsArticle: {
            findUnique: findUniqueMock,
        },
    }),
}));

import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";

const newsArticleId = "01970000-0000-7000-8000-000000000101";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("newsArticleReadOnlyRepository.getTitleById", () => {
    describe("success", () => {
        it("returns the title and publication state of the article", async () => {
            // Arrange
            const article = {
                title: "Public hearing",
                isPublic: true,
                isDraft: false,
            };
            findUniqueMock.mockResolvedValue(article);

            // Act
            const result =
                await newsArticleReadOnlyRepository.getTitleById(newsArticleId);

            // Assert
            expect(result).toEqual(article);
            expect(findUniqueMock).toHaveBeenCalledWith({
                select: { title: true, isPublic: true, isDraft: true },
                where: { id: newsArticleId },
            });
        });

        it("returns null for an article that does not exist", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const result =
                await newsArticleReadOnlyRepository.getTitleById(newsArticleId);

            // Assert
            expect(result).toBeNull();
        });
    });
});
