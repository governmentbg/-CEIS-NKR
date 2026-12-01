import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        folder: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            deleteMany: vi.fn(),
        },
        folderAccess: {
            createMany: vi.fn(),
            deleteMany: vi.fn(),
        },
        $queryRaw: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
}));

import { folderRepository } from "../../infrastructure/folder-repository";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("folderRepository", () => {
    describe("success", () => {
        it("reports no public status for a folder that does not exist", async () => {
            // Arrange
            databaseClientMock.$queryRaw.mockResolvedValue([]);

            // Act
            const isPublic = await folderRepository.lockPublicStatusById(
                createUuid(),
            );

            // Assert
            expect(isPublic).toBeNull();
        });

        it("skips locking when no folder ids are given", async () => {
            // Arrange
            const folderIds: string[] = [];

            // Act
            await folderRepository.lockManyByIdsForUpdate(folderIds);

            // Assert
            expect(databaseClientMock.$queryRaw).not.toHaveBeenCalled();
        });

        it("returns null when no folder has the given id", async () => {
            // Arrange
            databaseClientMock.folder.findUnique.mockResolvedValue(null);

            // Act
            const folder = await folderRepository.findById(createUuid());

            // Assert
            expect(folder).toBeNull();
        });

        it("returns null when no system folder is among the given ids", async () => {
            // Arrange
            databaseClientMock.folder.findFirst.mockResolvedValue(null);

            // Act
            const folder = await folderRepository.findSystemFolderByIds([
                createUuid(),
            ]);

            // Assert
            expect(folder).toBeNull();
        });

        it("returns null when no system root folder has the given name", async () => {
            // Arrange
            databaseClientMock.folder.findFirst.mockResolvedValue(null);

            // Act
            const folder =
                await folderRepository.findSystemRootFolderByName("Ministries");

            // Assert
            expect(folder).toBeNull();
        });

        it("skips revoking access when no folder ids are given", async () => {
            // Arrange
            const folderIds: string[] = [];

            // Act
            await folderRepository.revokeAccessForFolderIds(
                folderIds,
                createUuid(),
            );

            // Assert
            expect(
                databaseClientMock.folderAccess.deleteMany,
            ).not.toHaveBeenCalled();
        });

        it("skips deleting folders when no folder ids are given", async () => {
            // Arrange
            const folderIds: string[] = [];

            // Act
            await folderRepository.deleteManyByIds(folderIds);

            // Assert
            expect(databaseClientMock.folder.deleteMany).not.toHaveBeenCalled();
            expect(
                databaseClientMock.folderAccess.deleteMany,
            ).not.toHaveBeenCalled();
        });

        it("skips granting access when no folder ids are given", async () => {
            // Arrange
            const folderIds: string[] = [];

            // Act
            await folderRepository.grantAccessForFolderIds(
                folderIds,
                createUuid(),
                null,
            );

            // Assert
            expect(
                databaseClientMock.folderAccess.createMany,
            ).not.toHaveBeenCalled();
        });
    });
});
