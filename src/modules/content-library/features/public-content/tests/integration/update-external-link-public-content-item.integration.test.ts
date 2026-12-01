import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createFolder } from "../../../file-management/tests/integration/folder-initial-data-factory";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import { updateExternalLinkPublicContentItemAction } from "../../application/update-external-link-public-content-item/update-external-link-public-content-item.action";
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

describe("updateExternalLinkPublicContentItemAction", () => {
    describe("success", () => {
        it("persists the new name, url and visibility as a system moderator", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem({
                name: uniqueName("Old Name"),
                externalUrl: "https://old.example.com",
                isPublic: false,
            });
            const newName = uniqueName("New Name");
            redirectMock.mockClear();

            // Act
            await updateExternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: newName,
                externalUrl: "https://new.example.com",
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
            expect(persisted?.externalUrl).toBe("https://new.example.com");
            expect(persisted?.isPublic).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects an invalid externalUrl", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem({
                name: uniqueName("Old Name"),
                externalUrl: "https://old.example.com",
            });

            // Act
            const result = await updateExternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("Old Name"),
                externalUrl: "not a url",
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["externalUrl"]] });
        });

        it("does not find a public content item id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateExternalLinkPublicContentItemAction({
                publicContentItemId: missingPublicContentItemId,
                name: uniqueName("New Name"),
                externalUrl: "https://example.com",
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find an item that is not an external link", async () => {
            // Arrange
            const folder = await createFolder({ name: uniqueName("Folder") });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: folder.id,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateExternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Name"),
                externalUrl: "https://example.com",
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem({
                name: uniqueName("Old Name"),
                externalUrl: "https://old.example.com",
            });
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                updateExternalLinkPublicContentItemAction({
                    publicContentItemId: item.id,
                    name: uniqueName("New Name"),
                    externalUrl: "https://example.com",
                    isPublic: undefined,
                }),
            ).rejects.toThrow();
        });
    });
});
