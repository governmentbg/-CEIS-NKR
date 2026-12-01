import { describe, expect, it, vi } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { changeNewsArticleVisibilityAction } from "../../application/change-news-article-visibility/change-news-article-visibility.action";
import { completeNewsArticleDraftAction } from "../../application/complete-news-article-draft/complete-news-article-draft.action";
import { createDraftNewsArticleAction } from "../../application/create-draft-news-article/create-draft-news-article.action";
import { newsArticleReadOnlyRepository } from "../../infrastructure/news-article-read-only-repository";
import { newsArticleTestingRepository } from "./news-article-testing-repository";

// Large enough that both/all seeded articles in a test land on page 1
// regardless of how many other rows already exist in the table.
const A_PAGE_SIZE_THAT_FITS_EVERYTHING = 500;

async function createDraftNewsArticleId(): Promise<string> {
    const result = await createDraftNewsArticleAction();
    if (!result.isSuccess) {
        throw new Error("Expected createDraftNewsArticleAction to succeed");
    }
    return result.value.newsArticleId;
}

async function createNewsArticle({
    id,
    title,
    htmlContent = "<p>Test content</p>",
    isPublic = false,
    thumbnailImageId = null,
}: {
    readonly id?: string;
    readonly title: string;
    readonly htmlContent?: string;
    readonly isPublic?: boolean;
    readonly thumbnailImageId?: string | null;
}): Promise<{ readonly id: string }> {
    const articleId = id ?? (await createDraftNewsArticleId());
    const result = await completeNewsArticleDraftAction({
        id: articleId,
        title,
        htmlContent,
        isPublic: isPublic ? "on" : undefined,
        thumbnailImageId,
    });
    if (result && !result.isSuccess) {
        throw new Error(
            `Expected completeNewsArticleDraftAction to succeed in test setup: ${JSON.stringify(result.error)}`,
        );
    }
    return { id: articleId };
}

async function changeNewsArticleVisibility({
    id = createUuid(),
    isPublic = false,
}: {
    readonly id?: string;
    readonly isPublic?: boolean;
}): Promise<{ readonly id: string }> {
    const result = await changeNewsArticleVisibilityAction({
        id,
        isPublic,
    });
    if (result && !result.isSuccess) {
        throw new Error(
            `Expected changeNewsArticleVisibilityAction to succeed in test setup: ${JSON.stringify(result.error)}`,
        );
    }
    return { id };
}

describe("newsArticleReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("returns each article's id, title, visibility, thumbnail, and last-edited time", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const publicId = await createDraftNewsArticleId();
            const publicTitle = uniqueName("Registry Update");
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "thumb.png",
                scopeId: publicId,
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }
            const documentResult = await documentService.validateForAttach({
                documentId: uploaded.value.documentId,
                scopeId: publicId,
            });
            if (!documentResult.isSuccess) {
                throw new Error(
                    "Expected the seeded thumbnail document to be attachable",
                );
            }
            const expectedThumbnailImageUrl =
                documentService.getPublicDocumentUrl(documentResult.value);
            const beforeCreate = new Date();
            const publicArticle = await createNewsArticle({
                id: publicId,
                title: publicTitle,
                isPublic: true,
                thumbnailImageId: uploaded.value.documentId,
            });
            const afterCreate = new Date();
            const draftTitle = uniqueName("Draft Announcement");
            const draftArticle = await createNewsArticle({
                title: draftTitle,
            });

            // Act
            const result = await newsArticleReadOnlyRepository.findAll({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
            });

            // Assert
            const publicItem = result.items.find(
                (item) => item.id === publicArticle.id,
            );
            const draftItem = result.items.find(
                (item) => item.id === draftArticle.id,
            );
            expect(publicItem?.title).toBe(publicTitle);
            expect(publicItem?.isPublic).toBe(true);
            expect(publicItem?.thumbnailImageUrl).toBe(
                expectedThumbnailImageUrl,
            );
            expect(publicItem?.lastEditedAt.getTime()).toBeGreaterThanOrEqual(
                beforeCreate.getTime(),
            );
            expect(publicItem?.lastEditedAt.getTime()).toBeLessThanOrEqual(
                afterCreate.getTime(),
            );
            expect(draftItem?.title).toBe(draftTitle);
            expect(draftItem?.isPublic).toBe(false);
            expect(draftItem?.thumbnailImageUrl).toBeNull();
        });

        it("orders articles by createdAt, newest first", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const olderArticle = await createNewsArticle({
                title: uniqueName("Older Article"),
            });
            const newerArticle = await createNewsArticle({
                title: uniqueName("Newer Article"),
            });

            // Act
            const result = await newsArticleReadOnlyRepository.findAll({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
            });

            // Assert
            const ids = result.items.map((item) => item.id);
            expect(ids.indexOf(newerArticle.id)).toBeLessThan(
                ids.indexOf(olderArticle.id),
            );
        });

        it("excludes an unfinished draft that was never saved", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const savedArticle = await createNewsArticle({
                title: uniqueName("Saved Article"),
            });
            const draftNewsArticleId = await createDraftNewsArticleId();

            // Act
            const result = await newsArticleReadOnlyRepository.findAll({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
            });

            // Assert
            const ids = result.items.map((item) => item.id);
            expect(ids).toContain(savedArticle.id);
            expect(ids).not.toContain(draftNewsArticleId);
        });

        it("splits results across pages according to the requested page size", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const pageSize = 2;
            const seededArticles = await Promise.all([
                createNewsArticle({ title: uniqueName("Paged Article A") }),
                createNewsArticle({ title: uniqueName("Paged Article B") }),
                createNewsArticle({ title: uniqueName("Paged Article C") }),
            ]);
            const seededIds = seededArticles.map((article) => article.id);

            // Act
            const collectedItems: { readonly id: string }[] = [];
            let currentPage = 1;
            let totalPages = 1;
            do {
                const result = await newsArticleReadOnlyRepository.findAll({
                    page: currentPage,
                    pageSize,
                });
                expect(result.items.length).toBeLessThanOrEqual(pageSize);
                collectedItems.push(...result.items);
                totalPages = result.totalPages;
                currentPage++;
            } while (currentPage <= totalPages);

            // Assert
            const collectedSeededIds = collectedItems
                .map((item) => item.id)
                .filter((id) => seededIds.includes(id));
            expect(new Set(collectedSeededIds).size).toBe(seededIds.length);
        });

        it("matches an article by a word in its title", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const searchTerm = uniqueName("Concession");
            const matchingArticle = await createNewsArticle({
                title: `${searchTerm} Renewal Announcement`,
            });
            const nonMatchingArticle = await createNewsArticle({
                title: uniqueName("Unrelated Announcement"),
            });

            // Act
            const result = await newsArticleReadOnlyRepository.findAll({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
                search: searchTerm,
            });

            // Assert
            const ids = result.items.map((item) => item.id);
            expect(ids).toContain(matchingArticle.id);
            expect(ids).not.toContain(nonMatchingArticle.id);
        });

        it("matches an article by a word in its content", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const searchTerm = uniqueName("Concession");
            const matchingArticle = await createNewsArticle({
                title: uniqueName("Registry Update"),
                htmlContent: `<p>Details about the ${searchTerm} process.</p>`,
            });
            const nonMatchingArticle = await createNewsArticle({
                title: uniqueName("Other Update"),
                htmlContent: "<p>Unrelated content.</p>",
            });

            // Act
            const result = await newsArticleReadOnlyRepository.findAll({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
                search: searchTerm,
            });

            // Assert
            const ids = result.items.map((item) => item.id);
            expect(ids).toContain(matchingArticle.id);
            expect(ids).not.toContain(nonMatchingArticle.id);
        });
    });
});

describe("newsArticleReadOnlyRepository.findAllPublic", () => {
    describe("success", () => {
        it("excludes a hidden article while returning a public one", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const publicTitle = uniqueName("Public Registry Update");
            const publicArticle = await createNewsArticle({
                title: publicTitle,
                isPublic: true,
            });
            const draftTitle = uniqueName("Draft Announcement");
            const draftArticle = await createNewsArticle({
                title: draftTitle,
            });

            // Act
            const result = await newsArticleReadOnlyRepository.findAllPublic({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
            });

            // Assert
            const ids = result.items.map((item) => item.id);
            expect(ids).toContain(publicArticle.id);
            expect(ids).not.toContain(draftArticle.id);
        });

        it("orders articles by publishedAt, newest first", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            // The drafts are created on the real clock: a draft stamped with
            // the faked 2020 date reads as long abandoned to the document
            // sweep, which would delete it before it is ever saved.
            const olderDraftId = await createDraftNewsArticleId();
            const newerDraftId = await createDraftNewsArticleId();

            vi.useFakeTimers({ toFake: ["Date"] });
            try {
                vi.setSystemTime(new Date("2020-01-01T00:00:00.000Z"));
                const olderArticlePublishedSecond = await createNewsArticle({
                    id: olderDraftId,
                    title: uniqueName("Older Public Article"),
                    isPublic: false,
                });
                const newerArticlePublishedFirst = await createNewsArticle({
                    id: newerDraftId,
                    title: uniqueName("Newer Public Article"),
                    isPublic: true,
                });
                vi.setSystemTime(new Date("2020-01-01T00:00:01.000Z"));
                await changeNewsArticleVisibility({
                    id: olderArticlePublishedSecond.id,
                    isPublic: true,
                });

                // Act
                const result =
                    await newsArticleReadOnlyRepository.findAllPublic({
                        page: 1,
                        pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
                    });

                // Assert
                const ids = result.items.map((item) => item.id);
                expect(
                    ids.indexOf(newerArticlePublishedFirst.id),
                ).toBeGreaterThan(ids.indexOf(olderArticlePublishedSecond.id));
            } finally {
                vi.useRealTimers();
            }
        });

        it("matches a public article by a word in its content", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const searchTerm = uniqueName("Concession");
            const matchingArticle = await createNewsArticle({
                title: uniqueName("Registry Update"),
                htmlContent: `<p>Details about the ${searchTerm} process.</p>`,
                isPublic: true,
            });
            const nonMatchingArticle = await createNewsArticle({
                title: uniqueName("Other Update"),
                htmlContent: "<p>Unrelated content.</p>",
                isPublic: true,
            });

            // Act
            const result = await newsArticleReadOnlyRepository.findAllPublic({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
                search: searchTerm,
            });

            // Assert
            const ids = result.items.map((item) => item.id);
            expect(ids).toContain(matchingArticle.id);
            expect(ids).not.toContain(nonMatchingArticle.id);
        });

        it("excludes a hidden article even when its content matches the search term", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const searchTerm = uniqueName("Concession");
            const hiddenArticle = await createNewsArticle({
                title: uniqueName("Draft Update"),
                htmlContent: `<p>Details about the ${searchTerm} process.</p>`,
                isPublic: false,
            });

            // Act
            const result = await newsArticleReadOnlyRepository.findAllPublic({
                page: 1,
                pageSize: A_PAGE_SIZE_THAT_FITS_EVERYTHING,
                search: searchTerm,
            });

            // Assert
            const ids = result.items.map((item) => item.id);
            expect(ids).not.toContain(hiddenArticle.id);
        });
    });
});

describe("newsArticleReadOnlyRepository.findLatestPublic", () => {
    describe("success", () => {
        it("returns the most recently published articles, newest first", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const olderArticle = await createNewsArticle({
                title: uniqueName("Older Landing Article"),
                isPublic: true,
            });
            const newerArticle = await createNewsArticle({
                title: uniqueName("Newer Landing Article"),
                isPublic: true,
            });
            await newsArticleTestingRepository.setPublishedAt(
                olderArticle.id,
                new Date("2020-01-01T00:00:00.000Z"),
            );
            await newsArticleTestingRepository.setPublishedAt(
                newerArticle.id,
                new Date("2020-01-01T00:00:01.000Z"),
            );

            // Act
            const items = await newsArticleReadOnlyRepository.findLatestPublic(
                A_PAGE_SIZE_THAT_FITS_EVERYTHING,
            );

            // Assert
            const ids = items.map((item) => item.id);
            expect(ids.indexOf(newerArticle.id)).toBeLessThan(
                ids.indexOf(olderArticle.id),
            );
            expect(items.every((item) => item.publishedAt !== null)).toBe(true);
        });

        it("excludes a hidden article", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const publicArticle = await createNewsArticle({
                title: uniqueName("Public Landing Article"),
                isPublic: true,
            });
            const hiddenArticle = await createNewsArticle({
                title: uniqueName("Hidden Landing Article"),
                isPublic: false,
            });

            // Act
            const items = await newsArticleReadOnlyRepository.findLatestPublic(
                A_PAGE_SIZE_THAT_FITS_EVERYTHING,
            );

            // Assert
            const ids = items.map((item) => item.id);
            expect(ids).toContain(publicArticle.id);
            expect(ids).not.toContain(hiddenArticle.id);
        });

        it("returns no more articles than the requested limit", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const limit = 2;
            await createNewsArticle({
                title: uniqueName("Limited Landing Article A"),
                isPublic: true,
            });
            await createNewsArticle({
                title: uniqueName("Limited Landing Article B"),
                isPublic: true,
            });
            await createNewsArticle({
                title: uniqueName("Limited Landing Article C"),
                isPublic: true,
            });

            // Act
            const items =
                await newsArticleReadOnlyRepository.findLatestPublic(limit);

            // Assert
            expect(items).toHaveLength(limit);
        });

        it("excludes an unfinished draft that was never saved", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const draftNewsArticleId = await createDraftNewsArticleId();

            // Act
            const items = await newsArticleReadOnlyRepository.findLatestPublic(
                A_PAGE_SIZE_THAT_FITS_EVERYTHING,
            );

            // Assert
            const ids = items.map((item) => item.id);
            expect(ids).not.toContain(draftNewsArticleId);
        });
    });
});

describe("newsArticleReadOnlyRepository.findDetailsById", () => {
    describe("success", () => {
        it("returns the article's full editable details", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const title = uniqueName("Registry Update");
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "thumb.png",
                scopeId: id,
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }
            const documentResult = await documentService.validateForAttach({
                documentId: uploaded.value.documentId,
                scopeId: id,
            });
            if (!documentResult.isSuccess) {
                throw new Error(
                    "Expected the seeded thumbnail document to be attachable",
                );
            }
            const expectedThumbnailImageUrl =
                documentService.getPublicDocumentUrl(documentResult.value);
            const beforePublish = new Date();
            await createNewsArticle({
                id,
                title,
                isPublic: true,
                thumbnailImageId: uploaded.value.documentId,
            });
            const afterPublish = new Date();

            // Act
            const details =
                await newsArticleReadOnlyRepository.findDetailsById(id);

            // Assert
            expect(details?.id).toBe(id);
            expect(details?.title).toBe(title);
            expect(details?.htmlContent).toBe("<p>Test content</p>");
            expect(details?.isPublic).toBe(true);
            expect(details?.thumbnailImageId).toBe(uploaded.value.documentId);
            expect(details?.thumbnailImageUrl).toBe(expectedThumbnailImageUrl);
            expect(details?.publishedAt?.getTime()).toBeGreaterThanOrEqual(
                beforePublish.getTime(),
            );
            expect(details?.publishedAt?.getTime()).toBeLessThanOrEqual(
                afterPublish.getTime(),
            );
            expect(details?.lastEditedAt.getTime()).toBeGreaterThanOrEqual(
                beforePublish.getTime(),
            );
            expect(details?.lastEditedAt.getTime()).toBeLessThanOrEqual(
                afterPublish.getTime(),
            );
        });

        it("returns null for an article that does not exist", async () => {
            // Act
            const details = await newsArticleReadOnlyRepository.findDetailsById(
                createUuid(),
            );

            // Assert
            expect(details).toBeNull();
        });
    });
});
