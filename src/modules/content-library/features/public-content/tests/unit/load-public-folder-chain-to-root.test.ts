import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { getFolderMock } = vi.hoisted(() => ({ getFolderMock: vi.fn() }));

vi.mock("../../../file-management", () => ({ getFolder: getFolderMock }));

const { loadPublicFolderChainToRoot } = await import(
    "../../application/load-public-folder-chain-to-root/load-public-folder-chain-to-root"
);

const rootFolderId = createUuid();
const childFolderId = createUuid();
const siblingFolderId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("loadPublicFolderChainToRoot", () => {
    describe("success", () => {
        it("returns the chain from the target folder up to the root folder", async () => {
            // Arrange
            getFolderMock.mockImplementation(async (folderId: string) => {
                const folders: Record<string, unknown> = {
                    [childFolderId]: {
                        id: childFolderId,
                        name: "Child",
                        parentFolderId: rootFolderId,
                        isPublic: true,
                    },
                    [rootFolderId]: {
                        id: rootFolderId,
                        name: "Root",
                        parentFolderId: null,
                        isPublic: true,
                    },
                };
                return folders[folderId] ?? null;
            });

            // Act
            const chain = await loadPublicFolderChainToRoot(
                childFolderId,
                rootFolderId,
            );

            // Assert
            expect(chain).toEqual([
                {
                    id: childFolderId,
                    name: "Child",
                    parentFolderId: rootFolderId,
                    isPublic: true,
                },
                {
                    id: rootFolderId,
                    name: "Root",
                    parentFolderId: null,
                    isPublic: true,
                },
            ]);
        });

        it("returns null when the parent links loop without reaching the root folder", async () => {
            // Arrange
            getFolderMock.mockImplementation(async (folderId: string) => {
                const parentId =
                    folderId === childFolderId
                        ? siblingFolderId
                        : childFolderId;
                return {
                    id: folderId,
                    name: "Looping",
                    parentFolderId: parentId,
                    isPublic: true,
                };
            });

            // Act
            const chain = await loadPublicFolderChainToRoot(
                childFolderId,
                rootFolderId,
            );

            // Assert
            expect(chain).toBeNull();
            expect(getFolderMock).toHaveBeenCalledTimes(2);
        });
    });
});
