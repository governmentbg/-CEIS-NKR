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
import { createFolder } from "../../../file-management/tests/integration/folder-initial-data-factory";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import { updatePublicContentItemVisibilityAction } from "../../application/update-public-content-item-visibility/update-public-content-item-visibility.action";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { createInternalFolderLinkPublicContentItem } from "./public-content-item-initial-data-factory";

const missingPublicContentItemId = "00000000-0000-7000-8000-000000000000";

async function createExternalLinkItem({
    name,
    externalUrl,
    isPublic,
}: {
    readonly name: string;
    readonly externalUrl: string;
    readonly isPublic?: boolean;
}) {
    await createExternalLinkPublicContentItemAction({
        name,
        externalUrl,
        isPublic: isPublic ? "on" : undefined,
    });
    const items = await publicContentReadOnlyRepository.findAll();
    const item = items.find((candidate) => candidate.name === name);
    if (!item) {
        throw new Error(
            `Expected a public content item named "${name}" to be persisted`,
        );
    }
    return item;
}

describe("updatePublicContentItemVisibilityAction", () => {
    describe("success", () => {
        it("flips an external link's visibility from private to public and back to private", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem({
                name: uniqueName("External Link"),
                externalUrl: "https://example.com",
                isPublic: false,
            });

            // Act
            const toPublicResult =
                await updatePublicContentItemVisibilityAction({
                    publicContentItemId: item.id,
                    isPublic: true,
                });

            // Assert
            expectSuccessResult(toPublicResult);
            const persistedAsPublic =
                await publicContentReadOnlyRepository.findById(item.id);
            expect(persistedAsPublic?.isPublic).toBe(true);

            // Act
            const toPrivateResult =
                await updatePublicContentItemVisibilityAction({
                    publicContentItemId: item.id,
                    isPublic: false,
                });

            // Assert
            expectSuccessResult(toPrivateResult);
            const persistedAsPrivate =
                await publicContentReadOnlyRepository.findById(item.id);
            expect(persistedAsPrivate?.isPublic).toBe(false);
        });

        it("makes an internal folder link public even though its target folder is private", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Private folder"),
                isPublic: false,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: folder.id,
                isPublic: false,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updatePublicContentItemVisibilityAction({
                publicContentItemId: item.id,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted?.isPublic).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects a publicContentItemId that is not a valid uuid", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await updatePublicContentItemVisibilityAction({
                publicContentItemId: "not-a-uuid",
                isPublic: true,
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
            const result = await updatePublicContentItemVisibilityAction({
                publicContentItemId: missingPublicContentItemId,
                isPublic: true,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem({
                name: uniqueName("External Link"),
                externalUrl: "https://example.com",
                isPublic: false,
            });
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                updatePublicContentItemVisibilityAction({
                    publicContentItemId: item.id,
                    isPublic: true,
                }),
            ).rejects.toThrow();
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted?.isPublic).toBe(false);
        });
    });
});
