import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import {
    signInAsSeededSystemModerator,
    signOut,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { changeFileVisibilityAction } from "../../../file-management/application/change-file-visibility/change-file-visibility.action";
import { createFileEntryAction } from "../../../file-management/application/create-file-entry/create-file-entry.action";
import { createFolder } from "../../../file-management/tests/integration/folder-initial-data-factory";
import { getPublicFolderFileDownloadUrl } from "../../application/get-public-folder-file-download-url/get-public-folder-file-download-url";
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

describe("getPublicFolderFileDownloadUrl", () => {
    describe("success", () => {
        it("returns a presigned download url for a public file inside a public folder chain, for a published item", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const { documentId } = await createPublicFileEntry(
                root.id,
                "public.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: root.id,
                isPublic: true,
            });
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(documentId);
            expectSuccessResult(expectedUrlResult);
            signOut();

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: root.id,
                publicContentItemId: item.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });

        it("returns a presigned download url when the item is unpublished but the caller is an admin, and the chain is still fully public", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const { documentId } = await createPublicFileEntry(
                root.id,
                "draft.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Draft Folder Link"),
                folderId: root.id,
                isPublic: false,
            });

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: root.id,
                publicContentItemId: item.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("does not find when the content item does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const { documentId } = await createPublicFileEntry(
                root.id,
                "orphan.png",
            );
            signOut();

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: root.id,
                publicContentItemId: missingId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find when the item is not a folder link", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const { documentId } = await createPublicFileEntry(
                root.id,
                "unrelated.png",
            );
            const item = await createExternalLinkPublicContentItem({
                name: uniqueName("External Link"),
                externalUrl: "https://example.test",
                isPublic: true,
            });
            signOut();

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: root.id,
                publicContentItemId: item.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find when the folder chain includes a private ancestor", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const privateSub = await createFolder({
                name: "Private subfolder",
                parentFolderId: root.id,
                isPublic: false,
            });
            // changeFileVisibilityAction refuses to publish a file under a
            // private parent folder, so this can only be a plain file entry.
            const { documentId } = await createFileEntry(
                privateSub.id,
                "inside-private.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: root.id,
                isPublic: true,
            });
            signOut();

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: privateSub.id,
                publicContentItemId: item.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find when the folder chain includes a private ancestor, even for an admin session", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const privateSub = await createFolder({
                name: "Private subfolder",
                parentFolderId: root.id,
                isPublic: false,
            });
            const { documentId } = await createFileEntry(
                privateSub.id,
                "inside-private.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Draft Folder Link"),
                folderId: root.id,
                isPublic: false,
            });

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: privateSub.id,
                publicContentItemId: item.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find when the file itself is private", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const { documentId } = await createFileEntry(
                root.id,
                "confidential.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: root.id,
                isPublic: true,
            });
            signOut();

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: root.id,
                publicContentItemId: item.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find when the documentId does not belong to the requested folder", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const otherFolder = await createFolder({
                name: "Other folder",
                isPublic: true,
            });
            const { documentId } = await createPublicFileEntry(
                otherFolder.id,
                "elsewhere.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: root.id,
                isPublic: true,
            });
            signOut();

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: root.id,
                publicContentItemId: item.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a malformed folderId with a validation error", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const { documentId } = await createPublicFileEntry(
                root.id,
                "public.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Folder Link"),
                folderId: root.id,
                isPublic: true,
            });
            signOut();

            // Act
            const result = await getPublicFolderFileDownloadUrl({
                documentId,
                folderId: "not-a-uuid",
                publicContentItemId: item.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("forbids an anonymous request when the item is unpublished", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const root = await createFolder({ name: "Root", isPublic: true });
            const { documentId } = await createPublicFileEntry(
                root.id,
                "unpublished.png",
            );
            const item = await createInternalFolderLinkPublicContentItem({
                name: uniqueName("Unpublished Folder Link"),
                folderId: root.id,
                isPublic: false,
            });
            signOut();

            // Act / Assert
            await expect(
                getPublicFolderFileDownloadUrl({
                    documentId,
                    folderId: root.id,
                    publicContentItemId: item.id,
                }),
            ).rejects.toThrow();
        });
    });
});
