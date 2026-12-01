import { describe, expect, it } from "vitest";

import {
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    createConcedent,
    createPublicImageDocument,
} from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { changeFolderVisibilityAction } from "../../application/change-folder-visibility/change-folder-visibility.action";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { createFolderAction } from "../../application/create-folder/create-folder.action";
import { deleteFileEntryAction } from "../../application/delete-file-entry/delete-file-entry.action";
import { deleteFolderAction } from "../../application/delete-folder/delete-folder.action";
import { renameFileEntryAction } from "../../application/rename-file-entry/rename-file-entry.action";
import { renameFolderAction } from "../../application/rename-folder/rename-folder.action";
import { updateFolderAccessAction } from "../../application/update-folder-access/update-folder-access.action";
import { createFolder } from "./folder-initial-data-factory";

async function createFileEntry({
    folderId,
    name,
}: {
    readonly folderId: string;
    readonly name: string;
}): Promise<string> {
    const { documentId } = await createPublicImageDocument({
        scopeId: folderId,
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
    return result.value.fileEntryId;
}

function findEntry(
    operationType: ApplicationLogOperationType,
    contextKey: "folderId" | "fileEntryId",
    contextValue: string,
) {
    return applicationLogTestingRepository.findByOperationAndContextValue({
        operationType,
        contextKey,
        contextValue,
    });
}

describe("createFolderAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/CreateFolder entry for the acting moderator", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemModerator();
            const name = uniqueName("AppLog Created Folder");

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: null,
                name,
                parentFolderId: null,
            });

            // Assert
            expectSuccessResult(result);
            const { folderId } = result.value;
            const persisted = await findEntry(
                applicationLogOperationType.createFolder,
                "folderId",
                folderId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                folderId,
                name,
                parentFolderId: null,
            });
        });
    });
});

describe("renameFolderAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/RenameFolder entry carrying the new name", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Folder Before Rename"),
            });
            const { userId } = await signInAsSeededSystemModerator();
            const name = uniqueName("AppLog Folder After Rename");

            // Act
            const result = await renameFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                name,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.renameFolder,
                "folderId",
                folder.id,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ folderId: folder.id, name });
        });
    });
});

describe("deleteFolderAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/DeleteFolder entry counting the removed subtree", async () => {
            // Arrange
            const name = uniqueName("AppLog Deleted Folder");
            const folder = await createFolder({ name });
            const childFolder = await createFolder({
                name: uniqueName("AppLog Deleted Child Folder"),
                parentFolderId: folder.id,
            });
            const { userId } = await signInAsSeededSystemModerator();
            await createFileEntry({
                folderId: childFolder.id,
                name: "report.png",
            });

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.deleteFolder,
                "folderId",
                folder.id,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                folderId: folder.id,
                name,
                deletedFolderCount: 2,
                deletedFileEntryCount: 1,
            });
        });
    });
});

describe("changeFolderVisibilityAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/ChangeFolderVisibility entry when a folder is published", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Published Folder"),
            });
            const { userId } = await signInAsSeededSystemModerator();
            const isPublic = true;

            // Act
            const result = await changeFolderVisibilityAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                isPublic,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.changeFolderVisibility,
                "folderId",
                folder.id,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                folderId: folder.id,
                isPublic,
            });
        });

        it("records a FileAndFolder/ChangeFolderVisibility entry counting the cascaded descendants when a folder is hidden", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Hidden Folder"),
                isPublic: true,
            });
            const childFolder = await createFolder({
                name: uniqueName("AppLog Hidden Child Folder"),
                parentFolderId: folder.id,
                isPublic: true,
            });
            const { userId } = await signInAsSeededSystemModerator();
            await createFileEntry({
                folderId: childFolder.id,
                name: "report.png",
            });
            const isPublic = false;

            // Act
            const result = await changeFolderVisibilityAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                isPublic,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.changeFolderVisibility,
                "folderId",
                folder.id,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                folderId: folder.id,
                isPublic,
                hiddenFolderCount: 1,
                hiddenFileEntryCount: 1,
            });
        });
    });
});

describe("updateFolderAccessAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/UpdateFolderAccess entry listing the granted organizations", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Shared Folder"),
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("AppLog Access Municipality"),
                concedentName: uniqueName("AppLog Access Roads Concedent"),
            });
            const { userId } = await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: folder.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.updateFolderAccess,
                "folderId",
                folder.id,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                folderId: folder.id,
                grantedOrganizationIds: [organizationId],
                revokedOrganizationIds: [],
            });
        });
    });
});

describe("createFileEntryAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/CreateFileEntry entry for the acting moderator", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Upload Folder"),
            });
            const { userId } = await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });
            const name = "uploaded-report.png";

            // Act
            const result = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name,
                parentFolderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            const { fileEntryId } = result.value;
            const persisted = await findEntry(
                applicationLogOperationType.createFileEntry,
                "fileEntryId",
                fileEntryId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                fileEntryId,
                name,
                parentFolderId: folder.id,
            });
        });
    });
});

describe("renameFileEntryAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/RenameFileEntry entry carrying the new name", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Rename File Folder"),
            });
            const { userId } = await signInAsSeededSystemModerator();
            const fileEntryId = await createFileEntry({
                folderId: folder.id,
                name: "before-rename.png",
            });
            const baseName = "after-rename";

            // Act
            const result = await renameFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
                name: baseName,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.renameFileEntry,
                "fileEntryId",
                fileEntryId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({
                fileEntryId,
                name: `${baseName}.png`,
            });
        });
    });
});

describe("changeFileVisibilityAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/ChangeFileVisibility entry carrying the new visibility", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Public File Folder"),
                isPublic: true,
            });
            const { userId } = await signInAsSeededSystemModerator();
            const fileEntryId = await createFileEntry({
                folderId: folder.id,
                name: "published-report.png",
            });
            const isPublic = true;

            // Act
            const result = await changeFileVisibilityAction({
                concedentOrganizationId: null,
                fileEntryId,
                isPublic,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.changeFileVisibility,
                "fileEntryId",
                fileEntryId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ fileEntryId, isPublic });
        });
    });
});

describe("deleteFileEntryAction", () => {
    describe("success", () => {
        it("records a FileAndFolder/DeleteFileEntry entry for the acting moderator", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("AppLog Delete File Folder"),
            });
            const { userId } = await signInAsSeededSystemModerator();
            const name = "deleted-report.png";
            const fileEntryId = await createFileEntry({
                folderId: folder.id,
                name,
            });

            // Act
            const result = await deleteFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await findEntry(
                applicationLogOperationType.deleteFileEntry,
                "fileEntryId",
                fileEntryId,
            );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.fileAndFolder,
            );
            expect(persisted?.createdByUserId).toBe(userId);
            expect(persisted?.context).toEqual({ fileEntryId, name });
        });
    });
});
