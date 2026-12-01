import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createInternalLinkPublicContentItemAction } from "../../../public-content/application/create-internal-link-public-content-item/create-internal-link-public-content-item.action";
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { getFolderDeletePreviewAction } from "../../application/get-folder-delete-preview/get-folder-delete-preview.action";
import { createFolder } from "./folder-initial-data-factory";

describe("getFolderDeletePreviewAction", () => {
    describe("success", () => {
        it("counts every descendant folder and file", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: child.id,
            });
            const fileEntryResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: child.id,
            });
            if (!fileEntryResult.isSuccess) {
                throw new Error(
                    "Expected createFileEntryAction to succeed in test setup",
                );
            }

            // Act
            const result = await getFolderDeletePreviewAction({
                concedentOrganizationId: null,
                folderId: root.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.folderCount).toBe(1);
            expect(result.value.fileCount).toBe(1);
            expect(result.value.isReferencedByPublicContent).toBe(false);
        });

        it("reports isReferencedByPublicContent true when the folder itself is referenced", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            await createInternalLinkPublicContentItemAction({
                name: uniqueName("Folder Link"),
                targetType: "folder",
                targetId: folder.id,
                isPublic: "on",
            });

            // Act
            const result = await getFolderDeletePreviewAction({
                concedentOrganizationId: null,
                folderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.isReferencedByPublicContent).toBe(true);
        });

        it("reports isReferencedByPublicContent true when a descendant file is referenced", async () => {
            // Arrange
            const root = await createFolder({ name: "Root", isPublic: true });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: child.id,
            });
            const fileEntryResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: child.id,
            });
            if (!fileEntryResult.isSuccess) {
                throw new Error(
                    "Expected createFileEntryAction to succeed in test setup",
                );
            }
            const { fileEntryId } = fileEntryResult.value;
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
            await createInternalLinkPublicContentItemAction({
                name: uniqueName("File Link"),
                targetType: "file",
                targetId: fileEntryId,
                isPublic: undefined,
            });

            // Act
            const result = await getFolderDeletePreviewAction({
                concedentOrganizationId: null,
                folderId: root.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.isReferencedByPublicContent).toBe(true);
        });
    });
});
