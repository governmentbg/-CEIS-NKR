import { describe, expect, it } from "vitest";

import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { changeFileVisibilityAction } from "../../../file-management/application/change-file-visibility/change-file-visibility.action";
import { createFileEntryAction } from "../../../file-management/application/create-file-entry/create-file-entry.action";
import { createFolder } from "../../../file-management/tests/integration/folder-initial-data-factory";
import { getPublicContentFolderPreview } from "../../application/get-public-content-folder-preview/get-public-content-folder-preview";
import {
    createExternalLinkPublicContentItem,
    createInternalFolderLinkPublicContentItem,
} from "./public-content-item-initial-data-factory";

const missingId = "00000000-0000-7000-8000-000000000000";

async function createFileEntry(folderId: string, name: string) {
    const { documentId } = await createPublicImageDocument({
        scopeId: folderId,
        name,
    });
    const result = await createFileEntryAction({
        concedentOrganizationId: null,
        documentId,
        name,
        parentFolderId: folderId,
    });
    if (!result.isSuccess) {
        throw new Error(
            "Expected createFileEntryAction to succeed in test setup",
        );
    }
    return { fileEntryId: result.value.fileEntryId, documentId };
}

async function createPublicFileEntry(folderId: string, name: string) {
    const { fileEntryId, documentId } = await createFileEntry(folderId, name);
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
    return { fileEntryId, documentId };
}

describe("getPublicContentFolderPreview", () => {
    describe("success", () => {
        it("returns the linked root folder as a single item when it is public", async () => {
            // Arrange
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: null,
            });

            // Assert
            expect(result?.rootFolderIsPublic).toBe(true);
            expect(result?.currentFolder).toBeNull();
            expect(result?.path).toEqual([]);
            expect(result?.folders).toEqual([
                { id: rootFolder.id, name: rootFolder.name },
            ]);
            expect(result?.files).toEqual([]);
        });

        it("returns no items when the linked root folder is not public", async () => {
            // Arrange
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: false,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: null,
            });

            // Assert
            expect(result?.rootFolderIsPublic).toBe(false);
            expect(result?.folders).toEqual([]);
            expect(result?.files).toEqual([]);
        });

        it("lists only the public subfolders and files inside the root folder", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            const publicSubfolder = await createFolder({
                name: "Public subfolder",
                parentFolderId: rootFolder.id,
                isPublic: true,
            });
            await createFolder({
                name: "Private subfolder",
                parentFolderId: rootFolder.id,
                isPublic: false,
            });
            const publicFileEntry = await createPublicFileEntry(
                rootFolder.id,
                "public.png",
            );
            await createFileEntry(rootFolder.id, "private.png");
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: rootFolder.id,
            });

            // Assert
            expect(result?.rootFolderIsPublic).toBe(true);
            expect(result?.currentFolder?.id).toBe(rootFolder.id);
            expect(result?.currentFolder?.name).toBe(rootFolder.name);
            expect(result?.path).toEqual([]);
            expect(result?.folders).toEqual([
                { id: publicSubfolder.id, name: publicSubfolder.name },
            ]);
            expect(result?.files).toEqual([
                {
                    id: publicFileEntry.fileEntryId,
                    name: "public.png",
                    documentId: publicFileEntry.documentId,
                },
            ]);
        });

        it("drills into a public subfolder and returns the ancestor path including the root", async () => {
            // Arrange
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            const childFolder = await createFolder({
                name: "Child",
                parentFolderId: rootFolder.id,
                isPublic: true,
            });
            const grandchildFolder = await createFolder({
                name: "Grandchild",
                parentFolderId: childFolder.id,
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: grandchildFolder.id,
            });

            // Assert
            expect(result?.currentFolder?.id).toBe(grandchildFolder.id);
            expect(result?.path.map((folder) => folder.id)).toEqual([
                rootFolder.id,
                childFolder.id,
            ]);
        });

        it("returns null for a public content item that does not exist", async () => {
            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: missingId,
                folderId: null,
            });

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a public content item that is not a folder link", async () => {
            // Arrange
            const item = await createExternalLinkPublicContentItem({
                name: uniqueName("External Link"),
                externalUrl: "https://example.test",
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: null,
            });

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when browsing the root folder's content and the root is not public", async () => {
            // Arrange
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: false,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: rootFolder.id,
            });

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the requested folder is outside the linked folder's subtree", async () => {
            // Arrange
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            const unrelatedFolder = await createFolder({
                name: "Unrelated",
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: unrelatedFolder.id,
            });

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the requested folder is private", async () => {
            // Arrange
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            const privateSubfolder = await createFolder({
                name: "Private subfolder",
                parentFolderId: rootFolder.id,
                isPublic: false,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: privateSubfolder.id,
            });

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the requested folder does not exist", async () => {
            // Arrange
            const rootFolder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: rootFolder.id,
            });

            // Act
            const result = await getPublicContentFolderPreview({
                publicContentItemId: item.id,
                folderId: missingId,
            });

            // Assert
            expect(result).toBeNull();
        });
    });
});
