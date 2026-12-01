import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createDraftContentPageAction } from "../../application/create-draft-content-page/create-draft-content-page.action";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import { createPagePublicContentItemAction } from "../../application/create-page-public-content-item/create-page-public-content-item.action";
import { updatePagePublicContentItemAction } from "../../application/update-page-public-content-item/update-page-public-content-item.action";
import {
    type PageBackedPublicContentItemType,
    PublicContentItemType,
} from "../../domain/public-content-item-type";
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

async function createPageItem({
    name,
    htmlContent,
    isPublic,
    type = PublicContentItemType.Page,
}: {
    readonly name: string;
    readonly htmlContent: string;
    readonly isPublic?: boolean;
    readonly type?: PageBackedPublicContentItemType;
}) {
    const draftResult = await createDraftContentPageAction();
    if (!draftResult.isSuccess) {
        throw new Error(
            "Expected createDraftContentPageAction to succeed in test setup",
        );
    }
    await createPagePublicContentItemAction({
        type,
        name,
        pageId: draftResult.value.pageId,
        htmlContent,
        isPublic: isPublic ? "on" : undefined,
    });
    return findItemByName(name);
}

describe("updatePagePublicContentItemAction", () => {
    describe("success", () => {
        it("persists the new name, html content, and visibility as a system moderator", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createPageItem({
                name: uniqueName("Old Page"),
                htmlContent: "<p>Old</p>",
                isPublic: false,
            });
            const newName = uniqueName("New Page");
            redirectMock.mockClear();

            // Act
            await updatePagePublicContentItemAction({
                publicContentItemId: item.id,
                name: newName,
                htmlContent: "<p>New</p><script>alert(1)</script>",
                isPublic: "on",
            });

            // Assert
            expect(redirectMock).toHaveBeenLastCalledWith(
                "/admin/public-content",
            );
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted?.name).toBe(newName);
            expect(persisted?.isPublic).toBe(true);

            const contentPage =
                await publicContentTestingRepository.findContentPageById(
                    item.pageId ?? "",
                );
            expect(contentPage?.htmlContent).toBe("<p>New</p>");
        });

        it("persists the new name, html content, and visibility for a reference item", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createPageItem({
                name: uniqueName("Old Reference"),
                htmlContent: "<p>Old</p>",
                isPublic: false,
                type: PublicContentItemType.ReferencePage,
            });
            const newName = uniqueName("New Reference");

            // Act
            await updatePagePublicContentItemAction({
                publicContentItemId: item.id,
                name: newName,
                htmlContent: "<p>New</p>",
                isPublic: "on",
            });

            // Assert
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted?.name).toBe(newName);
            expect(persisted?.isPublic).toBe(true);
            expect(persisted?.type).toBe(PublicContentItemType.ReferencePage);

            const contentPage =
                await publicContentTestingRepository.findContentPageById(
                    item.pageId ?? "",
                );
            expect(contentPage?.htmlContent).toBe("<p>New</p>");
        });

        it("deletes a document no longer referenced after the update", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createPageItem({
                name: uniqueName("Old Page"),
                htmlContent: "<p>Old</p>",
            });
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId: item.pageId ?? "",
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            await updatePagePublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Page"),
                htmlContent: "<p>No image here</p>",
                isPublic: undefined,
            });

            // Assert
            const scopeId = await documentService.getScopeId(
                uploaded.value.documentId,
            );
            expectFailureResult(scopeId, { kind: failureKind.notFound });
        });

        it("keeps a document still referenced after the update", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createPageItem({
                name: uniqueName("Old Page"),
                htmlContent: "<p>Old</p>",
            });
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId: item.pageId ?? "",
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            await updatePagePublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Page"),
                htmlContent: `<img src="/public-content/documents/${uploaded.value.documentId}">`,
                isPublic: undefined,
            });

            // Assert
            const scopeId = await documentService.getScopeId(
                uploaded.value.documentId,
            );
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(item.pageId);
        });
    });

    describe("failure", () => {
        it("does not find a public content item id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await updatePagePublicContentItemAction({
                publicContentItemId: missingPublicContentItemId,
                name: uniqueName("New Page"),
                htmlContent: "<p>New</p>",
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find an item that is not a page", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem(
                uniqueName("External Link"),
            );

            // Act
            const result = await updatePagePublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Page"),
                htmlContent: "<p>New</p>",
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createPageItem({
                name: uniqueName("Old Page"),
                htmlContent: "<p>Old</p>",
            });
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                updatePagePublicContentItemAction({
                    publicContentItemId: item.id,
                    name: uniqueName("New Page"),
                    htmlContent: "<p>New</p>",
                    isPublic: undefined,
                }),
            ).rejects.toThrow();
        });
    });
});
