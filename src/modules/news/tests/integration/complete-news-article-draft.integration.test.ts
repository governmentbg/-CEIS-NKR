import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { completeNewsArticleDraftAction } from "../../application/complete-news-article-draft/complete-news-article-draft.action";
import { createDraftNewsArticleAction } from "../../application/create-draft-news-article/create-draft-news-article.action";
import { newsArticleTestingRepository } from "./news-article-testing-repository";

async function createDraftNewsArticleId(): Promise<string> {
    const result = await createDraftNewsArticleAction();
    if (!result.isSuccess) {
        throw new Error("Expected createDraftNewsArticleAction to succeed");
    }
    return result.value.newsArticleId;
}

describe("completeNewsArticleDraftAction", () => {
    describe("success", () => {
        it("persists a public article", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const title = uniqueName("Registry Update");

            // Act
            const result = await completeNewsArticleDraftAction({
                id,
                title,
                htmlContent: "<p>Hello</p>",
                isPublic: "on",
                thumbnailImageId: null,
            });

            // Assert
            expect(result.isSuccess).toBe(true);

            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.title).toBe(title);
            expect(persisted?.htmlContent).toBe("<p>Hello</p>");
            expect(persisted?.isPublic).toBe(true);
            expect(persisted?.isDraft).toBe(false);
            expect(persisted?.publishedByUserId).toBe(userId);
            expect(persisted?.publishedAt).not.toBeNull();
            expect(persisted?.lastEditedByUserId).toBe(userId);
            expect(persisted?.thumbnailImageId).toBeNull();
            expect(persisted?.thumbnailImageUrl).toBeNull();
        });

        it("persists a hidden article with no publish stamp", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const title = uniqueName("Draft Announcement");

            // Act
            await completeNewsArticleDraftAction({
                id,
                title,
                htmlContent: "<p>Hello</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.isPublic).toBe(false);
            expect(persisted?.publishedAt).toBeNull();
            expect(persisted?.publishedByUserId).toBeNull();
        });

        it("strips a script tag from the html content before persisting", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const title = uniqueName("Sanitized Article");

            // Act
            await completeNewsArticleDraftAction({
                id,
                title,
                htmlContent: "<p>Hello</p><script>alert(1)</script>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.htmlContent).toBe("<p>Hello</p>");
        });

        it("attaches a thumbnail document scoped to the article id and resolves its public url", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const title = uniqueName("Article With Thumbnail");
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
            await completeNewsArticleDraftAction({
                id,
                title,
                htmlContent: "<p>Hello</p>",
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

        it("deletes a previously uploaded document no longer referenced in the saved content", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId: id,
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            await completeNewsArticleDraftAction({
                id,
                title: uniqueName("Article Without Image"),
                htmlContent: "<p>No image here</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            const scopeId = await documentService.getScopeId(
                uploaded.value.documentId,
            );
            expectFailureResult(scopeId, { kind: failureKind.notFound });
        });

        it("keeps a previously uploaded document still referenced in the saved content", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId: id,
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            await completeNewsArticleDraftAction({
                id,
                title: uniqueName("Article With Image"),
                htmlContent: `<img src="/news/documents/${uploaded.value.documentId}">`,
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            const scopeId = await documentService.getScopeId(
                uploaded.value.documentId,
            );
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(id);
        });
    });

    describe("failure", () => {
        it("rejects an empty title", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();

            // Act
            const result = await completeNewsArticleDraftAction({
                id,
                title: "   ",
                htmlContent: "<p>Hello</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["title"]] });
        });

        it("rejects a thumbnail document scoped to a different id", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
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
            const result = await completeNewsArticleDraftAction({
                id,
                title: uniqueName("Mismatched Thumbnail Scope"),
                htmlContent: "<p>Hello</p>",
                isPublic: undefined,
                thumbnailImageId: uploaded.value.documentId,
            });

            // Assert
            expectFailureResult(result);
        });

        it("does not find an id that was never created as a draft", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await completeNewsArticleDraftAction({
                id: createUuid(),
                title: uniqueName("Missing Draft Article"),
                htmlContent: "<p>Hello</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a user without the news manage permission", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                completeNewsArticleDraftAction({
                    id: createUuid(),
                    title: uniqueName("Forbidden Article"),
                    htmlContent: "<p>Hello</p>",
                    isPublic: undefined,
                    thumbnailImageId: null,
                }),
            ).rejects.toThrow();
        });
    });
});
