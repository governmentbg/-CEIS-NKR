import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { databaseClientMock } = vi.hoisted(() => ({
    databaseClientMock: {
        concedentRootFolderEntry: {
            deleteMany: vi.fn(),
        },
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => databaseClientMock,
}));

import { concedentRootFoldersRepository } from "../../infrastructure/concedent-root-folders-repository";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("concedentRootFoldersRepository", () => {
    describe("success", () => {
        it("skips removing entries when no folder ids are given", async () => {
            // Arrange
            const folderIds: string[] = [];

            // Act
            await concedentRootFoldersRepository.removeFolderEntriesByFolderIds(
                folderIds,
            );

            // Assert
            expect(
                databaseClientMock.concedentRootFolderEntry.deleteMany,
            ).not.toHaveBeenCalled();
        });

        it("removes the entries of the given folders", async () => {
            // Arrange
            const folderIds = [createUuid(), createUuid()];

            // Act
            await concedentRootFoldersRepository.removeFolderEntriesByFolderIds(
                folderIds,
            );

            // Assert
            expect(
                databaseClientMock.concedentRootFolderEntry.deleteMany,
            ).toHaveBeenCalledWith({
                where: { folderId: { in: folderIds } },
            });
        });
    });
});
