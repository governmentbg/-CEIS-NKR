import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { changeFileVisibilityAction } from "../../../file-management/application/change-file-visibility/change-file-visibility.action";
import { changeFolderVisibilityAction } from "../../../file-management/application/change-folder-visibility/change-folder-visibility.action";
import { createFileEntryAction } from "../../../file-management/application/create-file-entry/create-file-entry.action";
import { createFolder } from "../../../file-management/tests/integration/folder-initial-data-factory";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import { updateInternalLinkPublicContentItemAction } from "../../application/update-internal-link-public-content-item/update-internal-link-public-content-item.action";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { createInternalFolderLinkPublicContentItem } from "./public-content-item-initial-data-factory";

const missingPublicContentItemId = "00000000-0000-7000-8000-000000000000";
const missingTargetId = "00000000-0000-7000-8000-000000000000";

async function createFileEntry(folderId: string) {
    const { documentId } = await createPublicImageDocument({
        scopeId: folderId,
    });
    const result = await createFileEntryAction({
        concedentOrganizationId: null,
        documentId,
        name: "report.png",
        parentFolderId: folderId,
    });
    if (!result.isSuccess) {
        throw new Error(
            "Expected createFileEntryAction to succeed in test setup",
        );
    }
    return result.value.fileEntryId;
}

async function createExternalLinkItem(name: string) {
    await createExternalLinkPublicContentItemAction({
        name,
        externalUrl: "https://example.com",
        isPublic: undefined,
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

async function createPublicFileEntry(folderId: string) {
    const fileEntryId = await createFileEntry(folderId);
    const visibilityResult = await changeFileVisibilityAction({
        concedentOrganizationId: null,
        fileEntryId,
        isPublic: true,
    });
    if (!visibilityResult.isSuccess) {
        throw new Error(
            "Expected changeFileVisibilityAction to succeed in test setup",
        );
    }
    return fileEntryId;
}

describe("updateInternalLinkPublicContentItemAction", () => {
    describe("success", () => {
        it("persists the new name, folder target and visibility as a system moderator", async () => {
            // Arrange
            const oldFolder = await createFolder({
                name: uniqueName("Old Folder"),
            });
            const newFolder = await createFolder({
                name: uniqueName("New Folder"),
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Old Name"),
                folderId: oldFolder.id,
                isPublic: false,
            });
            const newName = uniqueName("New Name");
            redirectMock.mockClear();
            await signInAsSeededSystemModerator();

            // Act
            await updateInternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: newName,
                targetType: "folder",
                targetId: newFolder.id,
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
            expect(persisted?.folderId).toBe(newFolder.id);
            expect(persisted?.isPublic).toBe(true);
        });

        it("switches an internal folder link to an internal file link", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Folder"),
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Old Name"),
                folderId: folder.id,
            });
            await signInAsSeededSystemModerator();
            const fileEntryId = await createPublicFileEntry(folder.id);

            // Act
            await updateInternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Name"),
                targetType: "file",
                targetId: fileEntryId,
                isPublic: undefined,
            });

            // Assert
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted?.fileEntryId).toBe(fileEntryId);
            expect(persisted?.folderId).toBeNull();
        });

        it("keeps an existing folder target that has since been hidden when only the name changes", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Folder"),
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Old Name"),
                folderId: folder.id,
            });
            const newName = uniqueName("New Name");
            await signInAsSeededSystemModerator();
            const hideResult = await changeFolderVisibilityAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                isPublic: false,
            });
            if (!hideResult.isSuccess) {
                throw new Error(
                    "Expected changeFolderVisibilityAction to succeed in test setup",
                );
            }

            // Act
            await updateInternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: newName,
                targetType: "folder",
                targetId: folder.id,
                isPublic: undefined,
            });

            // Assert
            const persisted = await publicContentReadOnlyRepository.findById(
                item.id,
            );
            expect(persisted?.name).toBe(newName);
            expect(persisted?.folderId).toBe(folder.id);
        });
    });

    describe("failure", () => {
        it("does not find a public content item id that does not exist", async () => {
            // Arrange
            const folder = await createFolder({ name: uniqueName("Folder") });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateInternalLinkPublicContentItemAction({
                publicContentItemId: missingPublicContentItemId,
                name: uniqueName("New Name"),
                targetType: "folder",
                targetId: folder.id,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find a folder that does not exist", async () => {
            // Arrange
            const folder = await createFolder({ name: uniqueName("Folder") });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Old Name"),
                folderId: folder.id,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateInternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Name"),
                targetType: "folder",
                targetId: missingTargetId,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find an item that is not an internal folder or file link", async () => {
            // Arrange
            const folder = await createFolder({ name: uniqueName("Folder") });
            await signInAsSeededSystemModerator();
            const item = await createExternalLinkItem(
                uniqueName("External Link"),
            );

            // Act
            const result = await updateInternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Name"),
                targetType: "folder",
                targetId: folder.id,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects changing to a private folder target", async () => {
            // Arrange
            const oldFolder = await createFolder({
                name: uniqueName("Old Folder"),
                isPublic: true,
            });
            const privateFolder = await createFolder({
                name: uniqueName("Private Folder"),
                isPublic: false,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Old Name"),
                folderId: oldFolder.id,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateInternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Name"),
                targetType: "folder",
                targetId: privateFolder.id,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("rejects changing to a private file target", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Folder"),
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Old Name"),
                folderId: folder.id,
            });
            await signInAsSeededSystemModerator();
            const fileEntryId = await createFileEntry(folder.id);

            // Act
            const result = await updateInternalLinkPublicContentItemAction({
                publicContentItemId: item.id,
                name: uniqueName("New Name"),
                targetType: "file",
                targetId: fileEntryId,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            const folder = await createFolder({ name: uniqueName("Folder") });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Old Name"),
                folderId: folder.id,
            });
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                updateInternalLinkPublicContentItemAction({
                    publicContentItemId: item.id,
                    name: uniqueName("New Name"),
                    targetType: "folder",
                    targetId: folder.id,
                    isPublic: undefined,
                }),
            ).rejects.toThrow();
        });
    });
});
