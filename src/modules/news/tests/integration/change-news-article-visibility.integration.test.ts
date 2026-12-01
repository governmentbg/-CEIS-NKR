import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { changeNewsArticleVisibilityAction } from "../../application/change-news-article-visibility/change-news-article-visibility.action";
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

async function createNewsArticle({
    isPublic = false,
}: {
    readonly isPublic?: boolean;
} = {}): Promise<{ readonly id: string }> {
    const id = await createDraftNewsArticleId();
    const result = await completeNewsArticleDraftAction({
        id,
        title: uniqueName("Registry Update"),
        htmlContent: "<p>Original content</p>",
        isPublic: isPublic ? "on" : undefined,
        thumbnailImageId: null,
    });
    if (result && !result.isSuccess) {
        throw new Error(
            `Expected completeNewsArticleDraftAction to succeed in test setup: ${JSON.stringify(result.error)}`,
        );
    }
    return { id };
}

describe("changeNewsArticleVisibilityAction", () => {
    describe("success", () => {
        it("stamps publishedAt and publishedByUserId when making a hidden article public", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle({ isPublic: false });

            // Act
            const result = await changeNewsArticleVisibilityAction({
                id,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.isPublic).toBe(true);
            expect(persisted?.publishedAt).not.toBeNull();
            expect(persisted?.publishedByUserId).toBe(userId);
        });

        it("keeps the last publish record as history when making a public article hidden", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle({ isPublic: true });
            const original = await newsArticleTestingRepository.findById(id);

            // Act
            const result = await changeNewsArticleVisibilityAction({
                id,
                isPublic: false,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.isPublic).toBe(false);
            expect(persisted?.publishedAt).toEqual(original?.publishedAt);
            expect(persisted?.publishedByUserId).toBe(
                original?.publishedByUserId,
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found failure for an article that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await changeNewsArticleVisibilityAction({
                id: createUuid(),
                isPublic: true,
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });

        it("forbids a user without the news manage permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const { id } = await createNewsArticle();
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                changeNewsArticleVisibilityAction({ id, isPublic: true }),
            ).rejects.toThrow();
            const persisted = await newsArticleTestingRepository.findById(id);
            expect(persisted?.isPublic).toBe(false);
        });
    });
});
