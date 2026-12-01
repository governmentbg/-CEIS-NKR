import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { completeNewsArticleDraftAction } from "../../application/complete-news-article-draft/complete-news-article-draft.action";
import { createDraftNewsArticleAction } from "../../application/create-draft-news-article/create-draft-news-article.action";
import { sweepNewsArticleDocuments } from "../../application/sweep-news-article-documents";
import { newsArticleTestingRepository } from "./news-article-testing-repository";

const graceHours = 24;

async function createDraftNewsArticleId(): Promise<string> {
    await signInAsSeededSystemModerator();
    const result = await createDraftNewsArticleAction();
    if (!result.isSuccess) {
        throw new Error("Expected createDraftNewsArticleAction to succeed");
    }
    return result.value.newsArticleId;
}

async function createUnlinkedDraftNewsArticle({
    createdAt,
}: {
    readonly createdAt: Date;
}): Promise<string> {
    const id = await createDraftNewsArticleId();

    await prisma.newsArticle.update({
        data: { createdAt, updatedAt: createdAt },
        where: { id },
    });

    return id;
}

async function createPublishedNewsArticle({
    title,
    htmlContent,
}: {
    readonly title: string;
    readonly htmlContent: string;
}): Promise<string> {
    const id = await createDraftNewsArticleId();

    await completeNewsArticleDraftAction({
        id,
        title,
        htmlContent,
        isPublic: undefined,
        thumbnailImageId: null,
    });

    return id;
}

async function createScopedDocument(
    scopeId: string,
    { createdAt }: { readonly createdAt?: Date } = {},
): Promise<string> {
    const created = await documentService.createGeneratedDocument({
        body: Buffer.from("test"),
        contentType: "image/png",
        name: "fixture.png",
        scopeId,
    });
    if (!created.isSuccess) {
        throw new Error(
            "Expected createGeneratedDocument to succeed in test setup",
        );
    }
    if (createdAt) {
        await prisma.document.update({
            data: { createdAt },
            where: { id: created.value.documentId },
        });
    }
    return created.value.documentId;
}

describe("sweepNewsArticleDocuments", () => {
    describe("success", () => {
        it("deletes an abandoned draft older than the grace period, with its documents", async () => {
            // Arrange
            const oldEnough = new Date(
                Date.now() - (graceHours + 1) * 60 * 60 * 1000,
            );
            const newsArticleId = await createUnlinkedDraftNewsArticle({
                createdAt: oldEnough,
            });
            const documentId = await createScopedDocument(newsArticleId);

            // Act
            await sweepNewsArticleDocuments();

            // Assert
            const persisted =
                await newsArticleTestingRepository.findById(newsArticleId);
            expect(persisted).toBeNull();
            const scopeId = await documentService.getScopeId(documentId);
            expectFailureResult(scopeId, { kind: failureKind.notFound });
        });

        it("does not touch an unlinked draft still within the grace period", async () => {
            // Arrange
            const newsArticleId = await createUnlinkedDraftNewsArticle({
                createdAt: new Date(),
            });
            const documentId = await createScopedDocument(newsArticleId);

            // Act
            await sweepNewsArticleDocuments();

            // Assert
            const persisted =
                await newsArticleTestingRepository.findById(newsArticleId);
            expect(persisted).not.toBeNull();
            const scopeId = await documentService.getScopeId(documentId);
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(newsArticleId);
        });

        it("deletes a stale unreferenced document on a published article as a backstop", async () => {
            // Arrange
            const newsArticleId = await createPublishedNewsArticle({
                title: uniqueName("Published Article"),
                htmlContent: "<p>Current</p>",
            });
            const oldEnough = new Date(
                Date.now() - (graceHours + 1) * 60 * 60 * 1000,
            );
            const documentId = await createScopedDocument(newsArticleId, {
                createdAt: oldEnough,
            });

            // Act
            await sweepNewsArticleDocuments();

            // Assert
            const persisted =
                await newsArticleTestingRepository.findById(newsArticleId);
            expect(persisted?.htmlContent).toBe("<p>Current</p>");
            const scopeId = await documentService.getScopeId(documentId);
            expectFailureResult(scopeId, { kind: failureKind.notFound });
        });

        it("keeps a freshly uploaded, unreferenced document on a published article within the grace period", async () => {
            // Arrange
            const newsArticleId = await createPublishedNewsArticle({
                title: uniqueName("Published Article With Fresh Upload"),
                htmlContent: "<p>Current</p>",
            });
            const documentId = await createScopedDocument(newsArticleId);

            // Act
            await sweepNewsArticleDocuments();

            // Assert
            const scopeId = await documentService.getScopeId(documentId);
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(newsArticleId);
        });

        it("keeps a document still referenced on a published article", async () => {
            // Arrange
            const newsArticleId = await createPublishedNewsArticle({
                title: uniqueName("Published Article With Image"),
                htmlContent: "<p>Placeholder</p>",
            });
            const oldEnough = new Date(
                Date.now() - (graceHours + 1) * 60 * 60 * 1000,
            );
            const documentId = await createScopedDocument(newsArticleId, {
                createdAt: oldEnough,
            });
            await prisma.newsArticle.update({
                data: {
                    htmlContent: `<img src="/news/documents/${documentId}">`,
                },
                where: { id: newsArticleId },
            });

            // Act
            await sweepNewsArticleDocuments();

            // Assert
            const scopeId = await documentService.getScopeId(documentId);
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(newsArticleId);
        });

        it("keeps a published article's current thumbnail as a backstop", async () => {
            // Arrange
            const newsArticleId = await createDraftNewsArticleId();
            const thumbnailId = await createScopedDocument(newsArticleId);
            await completeNewsArticleDraftAction({
                id: newsArticleId,
                title: uniqueName("Published Article With Thumbnail"),
                htmlContent: "<p>Current</p>",
                isPublic: undefined,
                thumbnailImageId: thumbnailId,
            });
            await prisma.document.update({
                data: {
                    createdAt: new Date(
                        Date.now() - (graceHours + 1) * 60 * 60 * 1000,
                    ),
                },
                where: { id: thumbnailId },
            });

            // Act
            await sweepNewsArticleDocuments();

            // Assert
            const scopeId = await documentService.getScopeId(thumbnailId);
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(newsArticleId);
        });
    });
});
