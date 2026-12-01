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
import { getPublicInternalFileLinkDownloadUrl } from "../../application/get-public-internal-file-link-download-url/get-public-internal-file-link-download-url";
import {
    createExternalLinkPublicContentItem,
    createInternalFileLinkPublicContentItem,
} from "./public-content-item-initial-data-factory";

const missingId = "00000000-0000-7000-8000-000000000000";

async function createPublicFileEntry(name: string) {
    await signInAsSeededSystemModerator();
    const folder = await createFolder({
        name: uniqueName("File link folder"),
        isPublic: true,
    });
    const { documentId } = await createPublicImageDocument({
        scopeId: folder.id,
        name,
    });
    const createResult = await createFileEntryAction({
        concedentOrganizationId: null,
        documentId,
        name,
        parentFolderId: folder.id,
    });
    expectSuccessResult(createResult);
    const visibilityResult = await changeFileVisibilityAction({
        concedentOrganizationId: null,
        fileEntryId: createResult.value.fileEntryId,
        isPublic: true,
    });
    expectSuccessResult(visibilityResult);
    return { fileEntryId: createResult.value.fileEntryId, documentId };
}

describe("getPublicInternalFileLinkDownloadUrl", () => {
    describe("success", () => {
        it("returns a presigned download url for a published item pointing at a public file", async () => {
            // Arrange
            const { fileEntryId, documentId } =
                await createPublicFileEntry("brochure.png");
            const item = await createInternalFileLinkPublicContentItem({
                name: uniqueName("File Link"),
                fileEntryId,
                isPublic: true,
            });
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(documentId);
            expectSuccessResult(expectedUrlResult);
            signOut();

            // Act
            const result = await getPublicInternalFileLinkDownloadUrl(item.id);

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });

        it("returns a presigned download url for an unpublished item when the caller is an admin", async () => {
            // Arrange
            const { fileEntryId } = await createPublicFileEntry("draft.png");
            const item = await createInternalFileLinkPublicContentItem({
                name: uniqueName("Draft File Link"),
                fileEntryId,
                isPublic: false,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await getPublicInternalFileLinkDownloadUrl(item.id);

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("does not find a content item that does not exist", async () => {
            // Arrange
            signOut();

            // Act
            const result =
                await getPublicInternalFileLinkDownloadUrl(missingId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find an item that is not an internal file link", async () => {
            // Arrange
            const item = await createExternalLinkPublicContentItem({
                name: uniqueName("External Link"),
                externalUrl: "https://example.test",
                isPublic: true,
            });
            signOut();

            // Act
            const result = await getPublicInternalFileLinkDownloadUrl(item.id);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find the target file when it is private", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const folder = await createFolder({
                name: uniqueName("Private file link folder"),
                isPublic: true,
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
                name: "confidential.png",
            });
            const createResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "confidential.png",
                parentFolderId: folder.id,
            });
            expectSuccessResult(createResult);
            const item = await createInternalFileLinkPublicContentItem({
                name: uniqueName("Private File Link"),
                fileEntryId: createResult.value.fileEntryId,
                isPublic: true,
            });
            signOut();

            // Act
            const result = await getPublicInternalFileLinkDownloadUrl(item.id);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find the target file when it is private, even for an unpublished item", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const folder = await createFolder({
                name: uniqueName("Unpublished private file link folder"),
                isPublic: true,
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
                name: "confidential-draft.png",
            });
            const createResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "confidential-draft.png",
                parentFolderId: folder.id,
            });
            expectSuccessResult(createResult);
            const item = await createInternalFileLinkPublicContentItem({
                name: uniqueName("Unpublished Private File Link"),
                fileEntryId: createResult.value.fileEntryId,
                isPublic: false,
            });
            signOut();

            // Act
            const result = await getPublicInternalFileLinkDownloadUrl(item.id);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids an anonymous request for an unpublished item", async () => {
            // Arrange
            const { fileEntryId } =
                await createPublicFileEntry("unpublished.png");
            const item = await createInternalFileLinkPublicContentItem({
                name: uniqueName("Unpublished File Link"),
                fileEntryId,
                isPublic: false,
            });
            signOut();

            // Act / Assert
            await expect(
                getPublicInternalFileLinkDownloadUrl(item.id),
            ).rejects.toThrow();
        });
    });
});
