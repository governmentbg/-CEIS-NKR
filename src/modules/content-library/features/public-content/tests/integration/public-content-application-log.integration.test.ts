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
import { createDraftContentPageAction } from "../../application/create-draft-content-page/create-draft-content-page.action";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import { createPagePublicContentItemAction } from "../../application/create-page-public-content-item/create-page-public-content-item.action";
import { deletePublicContentItemAction } from "../../application/delete-public-content-item/delete-public-content-item.action";
import { updateExternalLinkPublicContentItemAction } from "../../application/update-external-link-public-content-item/update-external-link-public-content-item.action";
import { updatePublicContentItemVisibilityAction } from "../../application/update-public-content-item-visibility/update-public-content-item-visibility.action";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";

const externalUrl = "https://example.com";

async function createExternalLinkItem(name: string): Promise<string> {
    await createExternalLinkPublicContentItemAction({
        name,
        externalUrl,
        isPublic: undefined,
    });
    const items = await publicContentReadOnlyRepository.findAll();
    const item = items.find((candidate) => candidate.name === name);
    if (!item) {
        throw new Error(
            `Expected a public content item named "${name}" to be persisted`,
        );
    }
    return item.id;
}

function findEntry(
    operationType: ApplicationLogOperationType,
    publicContentItemId: string,
) {
    return applicationLogTestingRepository.findByOperationAndContextValue({
        operationType,
        contextKey: "publicContentItemId",
        contextValue: publicContentItemId,
    });
}

describe("createExternalLinkPublicContentItemAction", () => {
    describe("success", () => {
        it("records a PublicContent/CreatePublicContentItem entry for the acting moderator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const name = uniqueName("AppLog External Link");

            // Act
            const publicContentItemId = await createExternalLinkItem(name);

            // Assert
            const persisted = await findEntry(
                applicationLogOperationType.createPublicContentItem,
                publicContentItemId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.publicContent,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                publicContentItemId,
                type: PublicContentItemType.ExternalLink,
                name,
            });
        });
    });
});

describe("createPagePublicContentItemAction", () => {
    describe("success", () => {
        it("records a PublicContent/CreatePublicContentItem entry carrying the page id", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const name = uniqueName("AppLog Page");
            const draftResult = await createDraftContentPageAction();
            expectSuccessResult(draftResult);
            const { pageId } = draftResult.value;

            // Act
            await createPagePublicContentItemAction({
                type: PublicContentItemType.Page,
                name,
                pageId,
                htmlContent: "<p>Hello</p>",
                isPublic: undefined,
            });

            // Assert
            const items = await publicContentReadOnlyRepository.findAll();
            const publicContentItemId = items.find(
                (item) => item.name === name,
            )?.id;
            if (!publicContentItemId) {
                throw new Error(
                    `Expected a public content item named "${name}" to be persisted`,
                );
            }
            const persisted = await findEntry(
                applicationLogOperationType.createPublicContentItem,
                publicContentItemId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.publicContent,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                publicContentItemId,
                type: PublicContentItemType.Page,
                name,
                pageId,
            });
        });
    });
});

describe("updateExternalLinkPublicContentItemAction", () => {
    describe("success", () => {
        it("records a PublicContent/UpdatePublicContentItem entry carrying the new name", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const publicContentItemId = await createExternalLinkItem(
                uniqueName("AppLog External Link Before Edit"),
            );
            const name = uniqueName("AppLog External Link After Edit");

            // Act
            await updateExternalLinkPublicContentItemAction({
                publicContentItemId,
                name,
                externalUrl,
                isPublic: undefined,
            });

            // Assert
            const persisted = await findEntry(
                applicationLogOperationType.updatePublicContentItem,
                publicContentItemId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.publicContent,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                publicContentItemId,
                type: PublicContentItemType.ExternalLink,
                name,
            });
        });
    });
});

describe("updatePublicContentItemVisibilityAction", () => {
    describe("success", () => {
        it("records a PublicContent/UpdatePublicContentItemVisibility entry carrying the new visibility", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const publicContentItemId = await createExternalLinkItem(
                uniqueName("AppLog External Link Visibility"),
            );
            const isPublic = true;

            // Act
            const result = await updatePublicContentItemVisibilityAction({
                publicContentItemId,
                isPublic,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.updatePublicContentItemVisibility,
                publicContentItemId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.publicContent,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                publicContentItemId,
                isPublic,
            });
        });
    });
});

describe("deletePublicContentItemAction", () => {
    describe("success", () => {
        it("records a PublicContent/DeletePublicContentItem entry for the acting moderator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const name = uniqueName("AppLog External Link Deleted");
            const publicContentItemId = await createExternalLinkItem(name);

            // Act
            const result = await deletePublicContentItemAction({
                publicContentItemId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.deletePublicContentItem,
                publicContentItemId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.publicContent,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                publicContentItemId,
                type: PublicContentItemType.ExternalLink,
                name,
            });
        });
    });
});
