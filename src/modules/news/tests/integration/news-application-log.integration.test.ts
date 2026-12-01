import { describe, expect, it } from "vitest";

import {
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { changeNewsArticleVisibilityAction } from "../../application/change-news-article-visibility/change-news-article-visibility.action";
import { completeNewsArticleDraftAction } from "../../application/complete-news-article-draft/complete-news-article-draft.action";
import { createDraftNewsArticleAction } from "../../application/create-draft-news-article/create-draft-news-article.action";
import { deleteNewsArticleAction } from "../../application/delete-news-article/delete-news-article.action";
import { updateNewsArticleAction } from "../../application/update-news-article/update-news-article.action";

async function createDraftNewsArticleId(): Promise<string> {
    const result = await createDraftNewsArticleAction();
    if (!result.isSuccess) {
        throw new Error(
            "Expected createDraftNewsArticleAction to succeed in test setup",
        );
    }
    return result.value.newsArticleId;
}

async function createNewsArticle(): Promise<string> {
    const id = await createDraftNewsArticleId();
    const result = await completeNewsArticleDraftAction({
        id,
        title: uniqueName("AppLog Article"),
        htmlContent: "<p>Hello</p>",
        isPublic: undefined,
        thumbnailImageId: null,
    });
    if (!result.isSuccess) {
        throw new Error(
            "Expected completeNewsArticleDraftAction to succeed in test setup",
        );
    }
    return id;
}

function findEntry(
    operationType: ApplicationLogOperationType,
    newsArticleId: string,
) {
    return applicationLogTestingRepository.findByOperationAndContextValue({
        operationType,
        contextKey: "newsArticleId",
        contextValue: newsArticleId,
    });
}

describe("completeNewsArticleDraftAction", () => {
    describe("success", () => {
        it("records a News/CreateNewsArticle entry for the acting moderator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const newsArticleId = await createDraftNewsArticleId();
            const title = uniqueName("AppLog Created Article");

            // Act
            const result = await completeNewsArticleDraftAction({
                id: newsArticleId,
                title,
                htmlContent: "<p>Hello</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.createNewsArticle,
                newsArticleId,
            );
            expect(persisted?.moduleType).toBe(applicationLogModuleType.news);
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ newsArticleId });
        });
    });
});

describe("updateNewsArticleAction", () => {
    describe("success", () => {
        it("records a News/UpdateNewsArticle entry for the acting moderator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const newsArticleId = await createNewsArticle();

            // Act
            const result = await updateNewsArticleAction({
                id: newsArticleId,
                title: uniqueName("AppLog Edited Article"),
                htmlContent: "<p>Edited</p>",
                isPublic: undefined,
                thumbnailImageId: null,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.updateNewsArticle,
                newsArticleId,
            );
            expect(persisted?.moduleType).toBe(applicationLogModuleType.news);
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ newsArticleId });
        });
    });
});

describe("changeNewsArticleVisibilityAction", () => {
    describe("success", () => {
        it("records a News/ChangeNewsArticleVisibility entry carrying the new visibility", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const newsArticleId = await createNewsArticle();
            const isPublic = true;

            // Act
            const result = await changeNewsArticleVisibilityAction({
                id: newsArticleId,
                isPublic,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.changeNewsArticleVisibility,
                newsArticleId,
            );
            expect(persisted?.moduleType).toBe(applicationLogModuleType.news);
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ newsArticleId, isPublic });
        });
    });
});

describe("deleteNewsArticleAction", () => {
    describe("success", () => {
        it("records a News/DeleteNewsArticle entry for the acting moderator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const newsArticleId = await createNewsArticle();

            // Act
            const result = await deleteNewsArticleAction({
                id: newsArticleId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.deleteNewsArticle,
                newsArticleId,
            );
            expect(persisted?.moduleType).toBe(applicationLogModuleType.news);
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ newsArticleId });
        });
    });
});
