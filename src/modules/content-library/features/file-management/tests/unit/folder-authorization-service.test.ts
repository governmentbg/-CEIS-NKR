import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/authorization", () => ({
    authorizationService: {
        requirePermissions: vi.fn(),
        hasPermissions: vi.fn(),
    },
    authorizationPermissions: {
        fileAndFolder: { manage: "manage", manageAll: "manage_all" },
    },
}));
vi.mock("../../application/get-folder/get-folder", () => ({
    getFolder: vi.fn(),
}));
vi.mock("../../application/get-file-entry/get-file-entry", () => ({
    getFileEntry: vi.fn(),
}));
vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
    forbidden: vi.fn(() => {
        throw new Error("NEXT_FORBIDDEN");
    }),
}));

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { getFileEntry } from "../../application/get-file-entry/get-file-entry";
import { getFolder } from "../../application/get-folder/get-folder";
import type { FileEntry } from "../../domain/file-entry";
import type { Folder } from "../../domain/folder";
import { folderAuthorizationService } from "../../folder-authorization-service";

const requirePermissions = vi.mocked(authorizationService.requirePermissions);
const hasPermissions = vi.mocked(authorizationService.hasPermissions);
const getFolderMock = vi.mocked(getFolder);
const getFileEntryMock = vi.mocked(getFileEntry);

const manageFileAndFolder = { fileAndFolder: ["manage"] };
const manageAllFileAndFolder = { fileAndFolder: ["manage_all"] };

function fakeFolder(organizationIds: readonly string[]): Folder {
    return {
        accesses: organizationIds.map((organizationId) => ({ organizationId })),
    } as unknown as Folder;
}

function fakeFileEntry(parentFolderId: string): FileEntry {
    return { parentFolderId } as unknown as FileEntry;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("folderAuthorizationService.canManageFolder", () => {
    describe("success", () => {
        it("checks only the manageAll permission for an admin acting at root", async () => {
            // Act
            await folderAuthorizationService.canManageFolder(null, null);

            // Assert
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageAllFileAndFolder,
            });
        });

        it("skips the folder access check for an admin even when a folder is given", async () => {
            // Arrange
            const folder = fakeFolder([]);

            // Act
            await folderAuthorizationService.canManageFolder(null, folder);

            // Assert
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageAllFileAndFolder,
            });
        });

        it("checks only the scoped manage permission for a concedent acting at root", async () => {
            // Arrange
            const organizationId = "org-1";

            // Act
            await folderAuthorizationService.canManageFolder(
                organizationId,
                null,
            );

            // Assert
            expect(requirePermissions).toHaveBeenCalledWith({
                organizationId,
                permissions: manageFileAndFolder,
            });
        });

        it("allows a concedent with a matching FolderAccess on the given folder", async () => {
            // Arrange
            const organizationId = "org-1";
            const folder = fakeFolder([organizationId, "org-2"]);

            // Act / Assert
            await expect(
                folderAuthorizationService.canManageFolder(
                    organizationId,
                    folder,
                ),
            ).resolves.toBeUndefined();
        });
    });

    describe("failure", () => {
        it("forbids a concedent without a FolderAccess on the given folder", async () => {
            // Arrange
            const organizationId = "org-1";
            const folder = fakeFolder(["org-2"]);

            // Act / Assert
            await expect(
                folderAuthorizationService.canManageFolder(
                    organizationId,
                    folder,
                ),
            ).rejects.toThrow("NEXT_FORBIDDEN");
            expect(requirePermissions).toHaveBeenCalledWith({
                organizationId,
                permissions: manageFileAndFolder,
            });
        });
    });
});

describe("folderAuthorizationService.canManageFolderById", () => {
    describe("success", () => {
        it("loads the folder, authorizes it, and returns it", async () => {
            // Arrange
            const organizationId = "org-1";
            const folderId = "folder-1";
            const folder = fakeFolder([organizationId]);
            getFolderMock.mockResolvedValue(folder);

            // Act
            const result = await folderAuthorizationService.canManageFolderById(
                organizationId,
                folderId,
            );

            // Assert
            expect(getFolderMock).toHaveBeenCalledWith(folderId);
            expect(result).toBe(folder);
        });
    });

    describe("failure", () => {
        it("throws notFound when the folder id does not resolve", async () => {
            // Arrange
            getFolderMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                folderAuthorizationService.canManageFolderById(
                    "org-1",
                    "missing-folder",
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
        });

        it("forbids a concedent without a FolderAccess on the resolved folder", async () => {
            // Arrange
            const folder = fakeFolder(["org-2"]);
            getFolderMock.mockResolvedValue(folder);

            // Act / Assert
            await expect(
                folderAuthorizationService.canManageFolderById(
                    "org-1",
                    "folder-1",
                ),
            ).rejects.toThrow("NEXT_FORBIDDEN");
        });
    });
});

describe("folderAuthorizationService.canManageFileEntryById", () => {
    describe("success", () => {
        it("loads the file entry, authorizes its parent folder, and returns it", async () => {
            // Arrange
            const organizationId = "org-1";
            const fileEntryId = "file-1";
            const fileEntry = fakeFileEntry("folder-1");
            const folder = fakeFolder([organizationId]);
            getFileEntryMock.mockResolvedValue(fileEntry);
            getFolderMock.mockResolvedValue(folder);

            // Act
            const result =
                await folderAuthorizationService.canManageFileEntryById(
                    organizationId,
                    fileEntryId,
                );

            // Assert
            expect(getFileEntryMock).toHaveBeenCalledWith(fileEntryId);
            expect(getFolderMock).toHaveBeenCalledWith(
                fileEntry.parentFolderId,
            );
            expect(result).toBe(fileEntry);
        });
    });

    describe("failure", () => {
        it("throws notFound when the file entry id does not resolve", async () => {
            // Arrange
            getFileEntryMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                folderAuthorizationService.canManageFileEntryById(
                    "org-1",
                    "missing-file",
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
            expect(getFolderMock).not.toHaveBeenCalled();
        });

        it("forbids a concedent without a FolderAccess on the file entry's parent folder", async () => {
            // Arrange
            const fileEntry = fakeFileEntry("folder-1");
            const folder = fakeFolder(["org-2"]);
            getFileEntryMock.mockResolvedValue(fileEntry);
            getFolderMock.mockResolvedValue(folder);

            // Act / Assert
            await expect(
                folderAuthorizationService.canManageFileEntryById(
                    "org-1",
                    "file-1",
                ),
            ).rejects.toThrow("NEXT_FORBIDDEN");
        });
    });
});

describe("folderAuthorizationService.canManageParentFolder", () => {
    describe("success", () => {
        it("checks permission only when the parent folder id is null", async () => {
            // Act
            const result =
                await folderAuthorizationService.canManageParentFolder(
                    null,
                    null,
                );

            // Assert
            expect(getFolderMock).not.toHaveBeenCalled();
            expect(result).toBeNull();
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: manageAllFileAndFolder,
            });
        });

        it("loads and returns the parent folder when a parent folder id is given", async () => {
            // Arrange
            const organizationId = "org-1";
            const folder = fakeFolder([organizationId]);
            getFolderMock.mockResolvedValue(folder);

            // Act
            const result =
                await folderAuthorizationService.canManageParentFolder(
                    organizationId,
                    "parent-folder-id",
                );

            // Assert
            expect(result).toBe(folder);
        });
    });

    describe("failure", () => {
        it("throws notFound when the parent folder id does not resolve", async () => {
            // Arrange
            getFolderMock.mockResolvedValue(null);

            // Act / Assert
            await expect(
                folderAuthorizationService.canManageParentFolder(
                    "org-1",
                    "missing-folder",
                ),
            ).rejects.toThrow("NEXT_NOT_FOUND");
        });
    });
});

describe("folderAuthorizationService.hasManagePermission", () => {
    describe("success", () => {
        it("checks the manageAll permission for an admin", async () => {
            // Arrange
            hasPermissions.mockResolvedValue(true);

            // Act
            const result =
                await folderAuthorizationService.hasManagePermission(null);

            // Assert
            expect(hasPermissions).toHaveBeenCalledWith({
                permissions: manageAllFileAndFolder,
            });
            expect(result).toBe(true);
        });

        it("returns false when the concedent lacks the manage permission", async () => {
            // Arrange
            const organizationId = "org-1";
            hasPermissions.mockResolvedValue(false);

            // Act
            const result =
                await folderAuthorizationService.hasManagePermission(
                    organizationId,
                );

            // Assert
            expect(hasPermissions).toHaveBeenCalledWith({
                organizationId,
                permissions: manageFileAndFolder,
            });
            expect(result).toBe(false);
        });
    });
});
