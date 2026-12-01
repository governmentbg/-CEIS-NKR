import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { addSystemAdminEmployee } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";
import { createDraftNewsArticleAction } from "../../application/create-draft-news-article/create-draft-news-article.action";
import { newsArticleTestingRepository } from "./news-article-testing-repository";

describe("createDraftNewsArticleAction", () => {
    describe("success", () => {
        it("persists a real, empty, unpublished draft article for a system moderator", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const first = await createDraftNewsArticleAction();
            const second = await createDraftNewsArticleAction();

            // Assert
            if (!first.isSuccess || !second.isSuccess) {
                throw new Error(
                    "Expected createDraftNewsArticleAction to succeed",
                );
            }
            expect(first.value.newsArticleId).not.toBe(
                second.value.newsArticleId,
            );

            const persisted = await newsArticleTestingRepository.findById(
                first.value.newsArticleId,
            );
            expect(persisted?.title).toBe("");
            expect(persisted?.htmlContent).toBe("");
            expect(persisted?.isPublic).toBe(false);
            expect(persisted?.isDraft).toBe(true);
        });
    });

    describe("failure", () => {
        it("forbids a user without the news manage permission", async () => {
            // Arrange
            await addSystemAdminEmployee({
                email: uniqueEmail("administrator-create-draft-article"),
                roles: [authorizationRoleNames.systemGlobalAdministrator],
                signInAsEmployee: true,
            });

            // Act / Assert
            await expect(createDraftNewsArticleAction()).rejects.toThrow();
        });
    });
});
