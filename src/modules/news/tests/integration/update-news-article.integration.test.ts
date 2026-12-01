import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { expectFailureResult } from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { completeNewsArticleDraftAction } from "../../application/complete-news-article-draft/complete-news-article-draft.action";
import { createDraftNewsArticleAction } from "../../application/create-draft-news-article/create-draft-news-article.action";
import { updateNewsArticleAction } from "../../application/update-news-article/update-news-article.action";
import { newsArticleTestingRepository } from "./news-article-testing-repository";

async function createDraftNewsArticleId(): Promise<string> {
    const result = await createDraftNewsArticleAction();
    if (!result.isSuccess) {
        throw new Error("Expected createDraftNewsArticleAction to succeed");
    }
    return result.value.newsArticleId;
}

async function createNewsArticle({
    isPublic = false,
    thumbnailImageId = null,
}: {
    readonly isPublic?: boolean;
    readonly thumbnailImageId?: string | null;
} = {}): Promise<{ readonly id: string }> {
    const id = await createDraftNewsArticleId();
    const result = await completeNewsArticleDraftAction({
        id,
        title: uniqueName("Registry Update"),
        htmlContent: "<p>Original content</p>",
        isPublic: isPublic ? "on" : undefined,
        thumbnailImageId,
    });
    if (result && !result.isSuccess) {
        throw new Error(
            `Expected completeNewsArticleDraftAction to succeed in test setup: ${JSON.stringify(result.error)}`,
        );
    }
    return { id };
}

describe("updateNewsArticleAction", () => {
    describe("success", () => {
        it("updates the title, html content, and thumbnail", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();
            const updatedTitle = uniqueName("Updated Registry Article");

            // Act
            const result = await updateNewsArticleAction({
                id,
                title: updatedTitle,
                htmlContent: "<p>Updated content</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            expect(result.isSuccess).toBe(true);
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.title).toBe(updatedTitle);
            expect(persisted?.htmlContent).toBe("<p>Updated content</p>");
        });

        it("strips a script tag from the html content before persisting", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();

            // Act
            await updateNewsArticleAction({
                id,
                title: uniqueName("Sanitized Update"),
                htmlContent: "<p>Updated content</p><script>alert(1)</script>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.htmlContent).toBe("<p>Updated content</p>");
        });

        it("leaves publishedAt and publishedByUserId unchanged when isPublic stays true", async () => {
            // Arrange
            const { userId: authorId } = await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle({ isPublic: true });
            const original = await newsArticleTestingRepository.findById(id);

            // Act
            await updateNewsArticleAction({
                id,
                title: uniqueName("Content-Only Edit"),
                htmlContent: "<p>Updated content</p>",
                isPublic: "on",
                thumbnailImageId: null,
            });

            // Assert
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.isPublic).toBe(true);
            expect(persisted?.publishedAt).toEqual(original?.publishedAt);
            expect(persisted?.publishedByUserId).toBe(authorId);
        });

        it("stamps publishedAt and publishedByUserId when isPublic transitions from hidden to public", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle({ isPublic: false });

            // Act
            await updateNewsArticleAction({
                id,
                title: uniqueName("Newly Published Article"),
                htmlContent: "<p>Updated content</p>",
                isPublic: "on",
                thumbnailImageId: null,
            });

            // Assert
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.isPublic).toBe(true);
            expect(persisted?.publishedAt).not.toBeNull();
            expect(persisted?.publishedByUserId).not.toBeNull();
        });

        it("keeps the last publish record as history when isPublic transitions from public to hidden", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle({ isPublic: true });
            const original = await newsArticleTestingRepository.findById(id);

            // Act
            await updateNewsArticleAction({
                id,
                title: uniqueName("Hidden Again"),
                htmlContent: "<p>Updated content</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.isPublic).toBe(false);
            expect(persisted?.publishedAt).toEqual(original?.publishedAt);
            expect(persisted?.publishedByUserId).toBe(
                original?.publishedByUserId,
            );
        });

        it("attaches a new thumbnail document scoped to the article id", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();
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
            const thumbnailImageId = uploaded.value.documentId;
            const documentResult = await documentService.validateForAttach({
                documentId: thumbnailImageId,
                scopeId: id,
            });
            if (!documentResult.isSuccess) {
                throw new Error(
                    "Expected the seeded thumbnail document to be attachable",
                );
            }
            const expectedThumbnailImageUrl =
                documentService.getPublicDocumentUrl(documentResult.value);

            // Act
            await updateNewsArticleAction({
                id,
                title: uniqueName("Article With New Thumbnail"),
                htmlContent: "<p>Updated content</p>",
                isPublic: undefined,
                thumbnailImageId,
            });

            // Assert
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.thumbnailImageId).toBe(thumbnailImageId);
            expect(persisted?.thumbnailImageUrl).toBe(
                expectedThumbnailImageUrl,
            );
        });
    });

    describe("failure", () => {
        it("rejects an empty title", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();

            // Act
            const result = await updateNewsArticleAction({
                id,
                title: "   ",
                htmlContent: "<p>Updated content</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["title"]] });
        });

        it("rejects a thumbnail document scoped to a different id", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "thumb.png",
                scopeId: createUuid(),
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            const result = await updateNewsArticleAction({
                id,
                title: uniqueName("Mismatched Thumbnail Scope"),
                htmlContent: "<p>Updated content</p>",
                isPublic: undefined,
                thumbnailImageId: uploaded.value.documentId,
            });

            // Assert
            expectFailureResult(result);
        });

        it("returns a not-found failure for an article that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateNewsArticleAction({
                id: createUuid(),
                title: uniqueName("Missing Article"),
                htmlContent: "<p>Updated content</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            expectFailureResult(result);
            if (!result.isSuccess) {
                expect(result.error.kind).toBe("not_found");
            }
        });

        it("forbids a user without the news manage permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                updateNewsArticleAction({
                    id,
                    title: uniqueName("Forbidden Update"),
                    htmlContent: "<p>Updated content</p>",
                    isPublic: undefined,
                    thumbnailImageId: null,
                }),
            ).rejects.toThrow();
        });
    });
});
