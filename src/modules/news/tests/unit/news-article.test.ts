import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    NewsArticle,
    NewsArticleHtmlContentMaxLength,
    NewsArticleTitleMaxLength,
} from "../../domain/news-article";

const NOW = new Date("2026-08-03T10:00:00.000Z");
const AUTHOR_USER_ID = "11111111-1111-7111-8111-111111111111";
const EDITOR_USER_ID = "22222222-2222-7222-8222-222222222222";
const THUMBNAIL_ID_1 = "33333333-3333-7333-8333-333333333333";
const THUMBNAIL_ID_2 = "44444444-4444-7444-8444-444444444444";

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});

afterEach(() => {
    vi.useRealTimers();
});

function buildDraftNewsArticle(): NewsArticle {
    return NewsArticle.createDraft(AUTHOR_USER_ID);
}

function buildNewsArticle(
    overrides: {
        readonly isPublic?: boolean;
        readonly thumbnailImageId?: string | null;
        readonly thumbnailImageUrl?: string | null;
    } = {},
): NewsArticle {
    const newsArticle = buildDraftNewsArticle();
    const result = newsArticle.updateContent(
        {
            title: "Registry Update",
            htmlContent: "<p>Hello</p>",
            contentText: "Hello",
            isPublic: overrides.isPublic ?? false,
            thumbnailImageId: overrides.thumbnailImageId ?? null,
            thumbnailImageUrl: overrides.thumbnailImageUrl ?? null,
        },
        AUTHOR_USER_ID,
    );
    if (!result.isSuccess) {
        throw new Error(
            "Expected NewsArticle.updateContent to succeed in test setup",
        );
    }
    return newsArticle;
}

describe("NewsArticle.createDraft", () => {
    describe("success", () => {
        it("creates an empty, unpublished draft stamped with the author", () => {
            // Act
            const newsArticle = NewsArticle.createDraft(AUTHOR_USER_ID);

            // Assert
            expect(newsArticle.title).toBe("");
            expect(newsArticle.htmlContent).toBe("");
            expect(newsArticle.isPublic).toBe(false);
            expect(newsArticle.isDraft).toBe(true);
            expect(newsArticle.thumbnailImageId).toBeNull();
            expect(newsArticle.publishedAt).toBeNull();
            expect(newsArticle.publishedByUserId).toBeNull();
            expect(newsArticle.lastEditedAt).toEqual(NOW);
            expect(newsArticle.lastEditedByUserId).toBe(AUTHOR_USER_ID);
        });

        it("generates a distinct id for each draft", () => {
            // Act
            const first = NewsArticle.createDraft(AUTHOR_USER_ID);
            const second = NewsArticle.createDraft(AUTHOR_USER_ID);

            // Assert
            expect(first.id).not.toBe(second.id);
        });
    });
});

describe("NewsArticle.updateContent", () => {
    describe("success", () => {
        it("trims and updates the title, html content and thumbnail, stamping the editor", () => {
            // Arrange
            const newsArticle = buildNewsArticle();
            vi.setSystemTime(new Date("2026-08-03T12:00:00.000Z"));

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "  Updated Title  ",
                    htmlContent: "  <p>Updated</p>  ",
                    contentText: "  Updated  ",
                    thumbnailImageId: THUMBNAIL_ID_1,
                    thumbnailImageUrl: "https://cdn.example.test/thumb.png",
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.title).toBe("Updated Title");
            expect(newsArticle.htmlContent).toBe("<p>Updated</p>");
            expect(newsArticle.contentText).toBe("Updated");
            expect(newsArticle.thumbnailImageId).toBe(THUMBNAIL_ID_1);
            expect(newsArticle.thumbnailImageUrl).toBe(
                "https://cdn.example.test/thumb.png",
            );
            expect(newsArticle.lastEditedAt).toEqual(
                new Date("2026-08-03T12:00:00.000Z"),
            );
            expect(newsArticle.lastEditedByUserId).toBe(EDITOR_USER_ID);
        });

        it("clears isDraft on the first successful save of a draft", () => {
            // Arrange
            const newsArticle = buildDraftNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Registry Update",
                    htmlContent: "<p>Hello</p>",
                    contentText: "Hello",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                AUTHOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.isDraft).toBe(false);
        });

        it("stamps publishedAt and publishedByUserId when a draft is saved as public", () => {
            // Arrange
            const newsArticle = buildDraftNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Registry Update",
                    htmlContent: "<p>Hello</p>",
                    contentText: "Hello",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: true,
                },
                AUTHOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.isPublic).toBe(true);
            expect(newsArticle.publishedAt).toEqual(NOW);
            expect(newsArticle.publishedByUserId).toBe(AUTHOR_USER_ID);
        });

        it("leaves isDraft false on a later edit of an already-saved article", () => {
            // Arrange
            const newsArticle = buildNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.isDraft).toBe(false);
        });

        it("does not touch publishedAt or publishedByUserId", () => {
            // Arrange
            const newsArticle = buildNewsArticle({ isPublic: true });
            const publishedAt = newsArticle.publishedAt;
            const publishedByUserId = newsArticle.publishedByUserId;

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: true,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.publishedAt).toEqual(publishedAt);
            expect(newsArticle.publishedByUserId).toBe(publishedByUserId);
        });

        it("emits no domain event when the thumbnail is unchanged", () => {
            // Arrange
            const newsArticle = buildNewsArticle({
                thumbnailImageId: THUMBNAIL_ID_1,
                thumbnailImageUrl: "https://cdn.example.test/thumb.png",
            });

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: THUMBNAIL_ID_1,
                    thumbnailImageUrl: "https://cdn.example.test/thumb.png",
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.domainEvents).toHaveLength(0);
        });

        it("emits NewsArticleThumbnailUpdatedEvent with the old and new document ids when the thumbnail changes", () => {
            // Arrange
            const newsArticle = buildNewsArticle({
                thumbnailImageId: THUMBNAIL_ID_1,
                thumbnailImageUrl: "https://cdn.example.test/old.png",
            });

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: THUMBNAIL_ID_2,
                    thumbnailImageUrl: "https://cdn.example.test/new.png",
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.domainEvents).toHaveLength(1);
            expect(result.value.domainEvents[0]?.payload).toEqual({
                newsArticleId: newsArticle.id,
                oldThumbnailImageId: THUMBNAIL_ID_1,
                newThumbnailImageId: THUMBNAIL_ID_2,
            });
        });

        it("emits a null old document id when the article had no thumbnail before", () => {
            // Arrange
            const newsArticle = buildNewsArticle({
                thumbnailImageId: null,
                thumbnailImageUrl: null,
            });

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: THUMBNAIL_ID_1,
                    thumbnailImageUrl: "https://cdn.example.test/new.png",
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.domainEvents[0]?.payload).toEqual({
                newsArticleId: newsArticle.id,
                oldThumbnailImageId: null,
                newThumbnailImageId: THUMBNAIL_ID_1,
            });
        });

        it("emits a null new document id when the thumbnail is removed", () => {
            // Arrange
            const newsArticle = buildNewsArticle({
                thumbnailImageId: THUMBNAIL_ID_1,
                thumbnailImageUrl: "https://cdn.example.test/old.png",
            });

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.domainEvents[0]?.payload).toEqual({
                newsArticleId: newsArticle.id,
                oldThumbnailImageId: THUMBNAIL_ID_1,
                newThumbnailImageId: null,
            });
        });
    });

    describe("failure", () => {
        it("rejects an empty title", () => {
            // Arrange
            const newsArticle = buildNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "   ",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["title"]] });
        });

        it("rejects a title exceeding the maximum length", () => {
            // Arrange
            const newsArticle = buildNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "x".repeat(NewsArticleTitleMaxLength + 1),
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["title"]] });
        });

        it("rejects empty html content", () => {
            // Arrange
            const newsArticle = buildNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "   ",
                    contentText: "",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
        });

        it("rejects html content exceeding the maximum length", () => {
            // Arrange
            const newsArticle = buildNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "x".repeat(
                        NewsArticleHtmlContentMaxLength + 1,
                    ),
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
        });

        it("rejects a thumbnailImageId that is not a valid uuid", () => {
            // Arrange
            const newsArticle = buildNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "Updated Title",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: "not-a-uuid",
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectFailureResult(result, {
                issuePaths: [["thumbnailImageId"]],
            });
        });

        it("leaves the article unchanged when validation fails", () => {
            // Arrange
            const newsArticle = buildNewsArticle();
            const title = newsArticle.title;

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "   ",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectFailureResult(result);
            expect(newsArticle.title).toBe(title);
        });

        it("leaves a draft's isDraft true when validation fails", () => {
            // Arrange
            const newsArticle = buildDraftNewsArticle();

            // Act
            const result = newsArticle.updateContent(
                {
                    title: "   ",
                    htmlContent: "<p>Updated</p>",
                    contentText: "Updated",
                    thumbnailImageId: null,
                    thumbnailImageUrl: null,
                    isPublic: false,
                },
                EDITOR_USER_ID,
            );

            // Assert
            expectFailureResult(result);
            expect(newsArticle.isDraft).toBe(true);
        });
    });
});

describe("NewsArticle.setPublic", () => {
    describe("success", () => {
        it("publishes a draft article, stamping the publisher and time", () => {
            // Arrange
            const newsArticle = buildNewsArticle({ isPublic: false });

            // Act
            const result = newsArticle.setPublic(true, AUTHOR_USER_ID);

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.isPublic).toBe(true);
            expect(newsArticle.publishedAt).toEqual(NOW);
            expect(newsArticle.publishedByUserId).toBe(AUTHOR_USER_ID);
        });

        it("re-publishing updates publishedAt and publishedByUserId to the latest publish", () => {
            // Arrange
            const newsArticle = buildNewsArticle({ isPublic: true });
            const laterDate = new Date("2026-08-03T15:00:00.000Z");
            vi.setSystemTime(laterDate);

            // Act
            const result = newsArticle.setPublic(true, EDITOR_USER_ID);

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.publishedAt).toEqual(laterDate);
            expect(newsArticle.publishedByUserId).toBe(EDITOR_USER_ID);
        });

        it("unpublishing keeps the last publish record as history", () => {
            // Arrange
            const newsArticle = buildNewsArticle({ isPublic: true });
            const publishedAt = newsArticle.publishedAt;
            const publishedByUserId = newsArticle.publishedByUserId;

            // Act
            const result = newsArticle.setPublic(false, EDITOR_USER_ID);

            // Assert
            expectSuccessResult(result);
            expect(newsArticle.isPublic).toBe(false);
            expect(newsArticle.publishedAt).toEqual(publishedAt);
            expect(newsArticle.publishedByUserId).toBe(publishedByUserId);
        });
    });
});
