import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryRawMock } = vi.hoisted(() => ({
    queryRawMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        $queryRaw: queryRawMock,
    }),
}));

import { newsArticleRepository } from "../../infrastructure/news-article-repository";

const newsArticleId = "01970000-0000-7000-8000-000000000102";
const thumbnailImageId = "01970000-0000-7000-8000-000000000103";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("newsArticleRepository.lockContentById", () => {
    describe("success", () => {
        it("returns the locked content and thumbnail of the article", async () => {
            // Arrange
            const row = {
                htmlContent: "<p>Notice</p>",
                thumbnailImageId,
            };
            queryRawMock.mockResolvedValue([row]);

            // Act
            const locked =
                await newsArticleRepository.lockContentById(newsArticleId);

            // Assert
            expect(locked).toEqual(row);
            expect(queryRawMock.mock.calls[0]?.[1]).toBe(newsArticleId);
        });

        it("returns null when the article no longer exists", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([]);

            // Act
            const locked =
                await newsArticleRepository.lockContentById(newsArticleId);

            // Assert
            expect(locked).toBeNull();
        });
    });
});
