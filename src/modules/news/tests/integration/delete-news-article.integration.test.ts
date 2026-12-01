import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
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
import { deleteNewsArticleAction } from "../../application/delete-news-article/delete-news-article.action";
import { newsArticleTestingRepository } from "./news-article-testing-repository";

async function createDraftNewsArticleId(): Promise<string> {
    const result = await createDraftNewsArticleAction();
    if (!result.isSuccess) {
        throw new Error("Expected createDraftNewsArticleAction to succeed");
    }
    return result.value.newsArticleId;
}

async function createNewsArticle(): Promise<{ readonly id: string }> {
    const id = await createDraftNewsArticleId();
    const result = await completeNewsArticleDraftAction({
        id,
        title: uniqueName("Registry Update"),
        htmlContent: "<p>Original content</p>",
        isPublic: undefined,
        thumbnailImageId: null,
    });
    if (result && !result.isSuccess) {
        throw new Error(
            `Expected completeNewsArticleDraftAction to succeed in test setup: ${JSON.stringify(result.error)}`,
        );
    }
    return { id };
}

describe("deleteNewsArticleAction", () => {
    describe("success", () => {
        it("deletes the news article", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();

            // Act
            const result = await deleteNewsArticleAction({ id });

            // Assert
            expectSuccessResult(result);
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted).toBeNull();
        });

        it("deletes the attached thumbnail document", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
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
            const created = await completeNewsArticleDraftAction({
                id,
                title: uniqueName("Registry Update"),
                htmlContent: "<p>Original content</p>",
                isPublic: undefined,
                thumbnailImageId,
            });
            if (created && !created.isSuccess) {
                throw new Error(
                    `Expected completeNewsArticleDraftAction to succeed in test setup: ${JSON.stringify(created.error)}`,
                );
            }

            // Act
            const result = await deleteNewsArticleAction({ id });

            // Assert
            expectSuccessResult(result);
            const persistedDocument = await prisma.document.findUnique({
                where: { id: thumbnailImageId },
            });
            expect(persistedDocument).toBeNull();
        });

        it("deletes a document referenced in the article body", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const id = await createDraftNewsArticleId();
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "body-image.png",
                scopeId: id,
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }
            const bodyImageId = uploaded.value.documentId;
            const created = await completeNewsArticleDraftAction({
                id,
                title: uniqueName("Registry Update"),
                htmlContent: `<img src="/news/documents/${bodyImageId}">`,
                isPublic: undefined,
                thumbnailImageId: null,
            });
            if (created && !created.isSuccess) {
                throw new Error(
                    `Expected completeNewsArticleDraftAction to succeed in test setup: ${JSON.stringify(created.error)}`,
                );
            }

            // Act
            const result = await deleteNewsArticleAction({ id });

            // Assert
            expectSuccessResult(result);
            const persistedDocument = await prisma.document.findUnique({
                where: { id: bodyImageId },
            });
            expect(persistedDocument).toBeNull();
        });
    });

    describe("failure", () => {
        it("returns a not-found failure for an article that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await deleteNewsArticleAction({ id: createUuid() });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });

        it("forbids a user without the news manage permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(deleteNewsArticleAction({ id })).rejects.toThrow();
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted).not.toBeNull();
        });
    });
});
