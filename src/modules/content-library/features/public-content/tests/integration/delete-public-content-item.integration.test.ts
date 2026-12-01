import { describe, expect, it } from "vitest";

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
import { createDraftContentPageAction } from "../../application/create-draft-content-page/create-draft-content-page.action";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import { createPagePublicContentItemAction } from "../../application/create-page-public-content-item/create-page-public-content-item.action";
import { deletePublicContentItemAction } from "../../application/delete-public-content-item/delete-public-content-item.action";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { publicContentTestingRepository } from "./public-content-testing-repository";

const missingPublicContentItemId = "00000000-0000-7000-8000-000000000000";

async function findItemByName(name: string) {
    const items = await publicContentReadOnlyRepository.findAll();
    const item = items.find((candidate) => candidate.name === name);
    if (!item) {
        throw new Error(
            `Expected a public content item named "${name}" to be persisted`,
        );
    }
    return item;
}

async function createExternalLinkItem(name: string) {
    await createExternalLinkPublicContentItemAction({
        name,
        externalUrl: "https://example.com",
        isPublic: undefined,
    });
    return findItemByName(name);
}

async function createPageItem(name: string) {
    const draftResult = await createDraftContentPageAction();
    if (!draftResult.isSuccess) {
        throw new Error(
            "Expected createDraftContentPageAction to succeed in test setup",
        );
    }
    await createPagePublicContentItemAction({
        type: PublicContentItemType.Page,
        name,
        pageId: draftResult.value.pageId,
        htmlContent: "<p>Hello</p>",
        isPublic: undefined,
    });
    return findItemByName(name);
}

describe("deletePublicContentItemAction", () => {
    describe("success", () => {
        it("deletes an external link item", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem(
                uniqueName("External Link"),
            );

            // Act
            const result = await deletePublicContentItemAction({
                publicContentItemId: item.id,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted).toBeNull();
        });

        it("deletes a page item and leaves its content page for the async cleanup sweep", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createPageItem(uniqueName("Page"));
            if (!item.pageId) {
                throw new Error(
                    "Expected the created page item to have a pageId",
                );
            }
            const pageId = item.pageId;

            // Act
            const result = await deletePublicContentItemAction({
                publicContentItemId: item.id,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted).toBeNull();
            const persistedContentPage =
                await publicContentTestingRepository.findContentPageById(
                    pageId,
                );
            expect(persistedContentPage).not.toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a publicContentItemId that is not a valid uuid", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await deletePublicContentItemAction({
                publicContentItemId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                issuePaths: [["publicContentItemId"]],
            });
        });

        it("does not find a public content item id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await deletePublicContentItemAction({
                publicContentItemId: missingPublicContentItemId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem(
                uniqueName("External Link"),
            );
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                deletePublicContentItemAction({
                    publicContentItemId: item.id,
                }),
            ).rejects.toThrow();
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted).not.toBeNull();
        });
    });
});
