import { beforeEach, describe, expect, it, vi } from "vitest";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        folder: {
            findMany: vi.fn(),
        },
        fileEntry: {
            findMany: vi.fn(),
        },
        folderAccess: {
            findMany: vi.fn(),
        },
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
}));

import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("fileManagementReadOnlyRepository", () => {
    describe("success", () => {
        it("returns no folders without querying when no folder ids are given", async () => {
            // Arrange
            const folderIds: string[] = [];

            // Act
            const folders =
                await fileManagementReadOnlyRepository.findFoldersByIds(
                    folderIds,
                );

            // Assert
            expect(folders).toEqual([]);
            expect(databaseClientMock.folder.findMany).not.toHaveBeenCalled();
        });

        it("returns no child folders without querying when no parent ids are given", async () => {
            // Arrange
            const parentFolderIds: string[] = [];

            // Act
            const folders =
                await fileManagementReadOnlyRepository.findFoldersByParentIds(
                    parentFolderIds,
                );

            // Assert
            expect(folders).toEqual([]);
            expect(databaseClientMock.folder.findMany).not.toHaveBeenCalled();
        });

        it("returns no file entries without querying when no folder ids are given", async () => {
            // Arrange
            const folderIds: string[] = [];

            // Act
            const fileEntries =
                await fileManagementReadOnlyRepository.findFileEntriesByFolderIds(
                    folderIds,
                );

            // Assert
            expect(fileEntries).toEqual([]);
            expect(
                databaseClientMock.fileEntry.findMany,
            ).not.toHaveBeenCalled();
        });

        it("returns no accessible folder ids without querying when no folder ids are given", async () => {
            // Arrange
            const noFolderIds: string[] = [];

            // Act
            const accessibleFolderIds =
                await fileManagementReadOnlyRepository.findFolderIdsWithAccess(
                    noFolderIds,
                    "organization-1",
                );

            // Assert
            expect(accessibleFolderIds).toEqual([]);
            expect(
                databaseClientMock.folderAccess.findMany,
            ).not.toHaveBeenCalled();
        });
    });
});
