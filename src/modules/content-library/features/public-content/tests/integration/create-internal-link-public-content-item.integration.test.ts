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
import { createFileEntryAction } from "../../../file-management/application/create-file-entry/create-file-entry.action";
import { createFolder } from "../../../file-management/tests/integration/folder-initial-data-factory";
import { createInternalLinkPublicContentItemAction } from "../../application/create-internal-link-public-content-item/create-internal-link-public-content-item.action";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";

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

describe("createInternalLinkPublicContentItemAction", () => {
    describe("success", () => {
        it("persists a new folder link as a system moderator and redirects to the list", async () => {
            // Arrange
            const name = uniqueName("Folder Link");
            const folder = await createFolder({
                name: uniqueName("Folder"),
                isPublic: true,
            });
            redirectMock.mockClear();
            await signInAsSeededSystemModerator();

            // Act
            await createInternalLinkPublicContentItemAction({
                name,
                targetType: "folder",
                targetId: folder.id,
                isPublic: "on",
            });

            // Assert
            expect(redirectMock).toHaveBeenLastCalledWith(
                "/admin/public-content",
            );
            const items = await publicContentReadOnlyRepository.findAll();
            const persisted = items.find((item) => item.name === name);
            expect(persisted?.folderId).toBe(folder.id);
            expect(persisted?.isPublic).toBe(true);
        });

        it("persists a new file link as a system moderator and redirects to the list", async () => {
            // Arrange
            const name = uniqueName("File Link");
            const folder = await createFolder({
                name: uniqueName("Folder"),
                isPublic: true,
            });
            redirectMock.mockClear();
            await signInAsSeededSystemModerator();
            const fileEntryId = await createPublicFileEntry(folder.id);

            // Act
            await createInternalLinkPublicContentItemAction({
                name,
                targetType: "file",
                targetId: fileEntryId,
                isPublic: undefined,
            });

            // Assert
            expect(redirectMock).toHaveBeenLastCalledWith(
                "/admin/public-content",
            );
            const items = await publicContentReadOnlyRepository.findAll();
            const persisted = items.find((item) => item.name === name);
            expect(persisted?.fileEntryId).toBe(fileEntryId);
            expect(persisted?.isPublic).toBe(false);
        });
    });

    describe("failure", () => {
        it("does not find a folder that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await createInternalLinkPublicContentItemAction({
                name: uniqueName("Missing Folder Link"),
                targetType: "folder",
                targetId: missingTargetId,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find a file that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await createInternalLinkPublicContentItemAction({
                name: uniqueName("Missing File Link"),
                targetType: "file",
                targetId: missingTargetId,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a private folder as a target", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Private Folder"),
                isPublic: false,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await createInternalLinkPublicContentItemAction({
                name: uniqueName("Private Folder Link"),
                targetType: "folder",
                targetId: folder.id,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("rejects a private file as a target", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Folder"),
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const fileEntryId = await createFileEntry(folder.id);

            // Act
            const result = await createInternalLinkPublicContentItemAction({
                name: uniqueName("Private File Link"),
                targetType: "file",
                targetId: fileEntryId,
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Folder"),
                isPublic: true,
            });
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                createInternalLinkPublicContentItemAction({
                    name: uniqueName("Forbidden Link"),
                    targetType: "folder",
                    targetId: folder.id,
                    isPublic: undefined,
                }),
            ).rejects.toThrow();
        });
    });
});
