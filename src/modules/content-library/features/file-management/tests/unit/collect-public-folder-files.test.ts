import { beforeEach, describe, expect, it, vi } from "vitest";

import { FolderDownloadLimitExceededError } from "../../domain/folder-download-limit-error";

const {
    findFoldersByParentIdsMock,
    findFileEntriesByFolderIdsMock,
    findSizesByIdsMock,
} = vi.hoisted(() => ({
    findFoldersByParentIdsMock: vi.fn(),
    findFileEntriesByFolderIdsMock: vi.fn(),
    findSizesByIdsMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        findSizesByIds: findSizesByIdsMock,
    },
}));

vi.mock("../../infrastructure/file-management-read-only-repository", () => ({
    fileManagementReadOnlyRepository: {
        findFoldersByParentIds: findFoldersByParentIdsMock,
        findFileEntriesByFolderIds: findFileEntriesByFolderIdsMock,
    },
}));

import {
    collectPublicFolderFiles,
    MaxPublicFolderDownloadEntries,
    MaxPublicFolderDownloadTotalBytes,
} from "../../application/collect-public-folder-files/collect-public-folder-files";

const rootFolderId = "root-1";

type FolderRow = { id: string; name: string; parentFolderId: string | null };
type FileRow = { documentId: string; name: string; parentFolderId: string };

function givenTree(
    folders: Record<string, FolderRow[]>,
    files: Record<string, FileRow[]>,
): void {
    findFoldersByParentIdsMock.mockImplementation(
        async (folderIds: string[]) => folders[folderIds.join(",")] ?? [],
    );
    findFileEntriesByFolderIdsMock.mockImplementation(
        async (folderIds: string[]) => files[folderIds.join(",")] ?? [],
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    findSizesByIdsMock.mockResolvedValue(new Map());
    givenTree({}, {});
});

describe("collectPublicFolderFiles", () => {
    describe("success", () => {
        it("collects the files and folders of nested levels with their relative paths", async () => {
            // Arrange
            givenTree(
                {
                    [rootFolderId]: [
                        {
                            id: "folder-1",
                            name: "Contracts",
                            parentFolderId: rootFolderId,
                        },
                    ],
                },
                {
                    [rootFolderId]: [
                        {
                            documentId: "doc-1",
                            name: "a.pdf",
                            parentFolderId: rootFolderId,
                        },
                    ],
                    "folder-1": [
                        {
                            documentId: "doc-2",
                            name: "b.pdf",
                            parentFolderId: "folder-1",
                        },
                    ],
                },
            );
            findSizesByIdsMock.mockResolvedValue(
                new Map([
                    ["doc-1", 100],
                    ["doc-2", 200],
                ]),
            );

            // Act
            const entries = await collectPublicFolderFiles(rootFolderId);

            // Assert
            expect(entries).toEqual([
                { type: "file", documentId: "doc-1", relativePath: "a.pdf" },
                { type: "directory", relativePath: "Contracts" },
                {
                    type: "file",
                    documentId: "doc-2",
                    relativePath: "Contracts/b.pdf",
                },
            ]);
            expect(findSizesByIdsMock).toHaveBeenCalledWith(["doc-1"]);
            expect(findSizesByIdsMock).toHaveBeenCalledWith(["doc-2"]);
        });

        it("prefixes a folder nested two levels deep with the full path of its ancestors", async () => {
            // Arrange
            givenTree(
                {
                    [rootFolderId]: [
                        {
                            id: "folder-1",
                            name: "Contracts",
                            parentFolderId: rootFolderId,
                        },
                    ],
                    "folder-1": [
                        {
                            id: "folder-2",
                            name: "2026",
                            parentFolderId: "folder-1",
                        },
                    ],
                },
                {},
            );

            // Act
            const entries = await collectPublicFolderFiles(rootFolderId);

            // Assert
            expect(entries).toEqual([
                { type: "directory", relativePath: "Contracts" },
                { type: "directory", relativePath: "Contracts/2026" },
            ]);
        });

        it("places a file whose parent folder is unknown at the root of the download", async () => {
            // Arrange
            givenTree(
                {},
                {
                    [rootFolderId]: [
                        {
                            documentId: "doc-1",
                            name: "orphan.pdf",
                            parentFolderId: "missing-folder",
                        },
                    ],
                },
            );

            // Act
            const entries = await collectPublicFolderFiles(rootFolderId);

            // Assert
            expect(entries).toEqual([
                {
                    type: "file",
                    documentId: "doc-1",
                    relativePath: "orphan.pdf",
                },
            ]);
        });

        it("places folders without a parent or with an unknown parent at the root of the download", async () => {
            // Arrange
            givenTree(
                {
                    [rootFolderId]: [
                        { id: "loose", name: "Loose", parentFolderId: null },
                        {
                            id: "stray",
                            name: "Stray",
                            parentFolderId: "missing-folder",
                        },
                    ],
                },
                {},
            );

            // Act
            const entries = await collectPublicFolderFiles(rootFolderId);

            // Assert
            expect(entries).toEqual([
                { type: "directory", relativePath: "Loose" },
                { type: "directory", relativePath: "Stray" },
            ]);
        });

        it("lists only public folders and files at every level", async () => {
            // Arrange
            givenTree({}, {});

            // Act
            await collectPublicFolderFiles(rootFolderId);

            // Assert
            expect(findFoldersByParentIdsMock).toHaveBeenCalledWith(
                [rootFolderId],
                expect.objectContaining({ isPublic: true }),
            );
            expect(findFileEntriesByFolderIdsMock).toHaveBeenCalledWith(
                [rootFolderId],
                expect.objectContaining({ isPublic: true }),
            );
        });
    });

    describe("failure", () => {
        it("throws when the folder holds more entries than the download allows", async () => {
            // Arrange
            const tooManyFiles = Array.from(
                { length: MaxPublicFolderDownloadEntries + 1 },
                (_, index) => ({
                    documentId: `doc-${index}`,
                    name: `file-${index}.txt`,
                    parentFolderId: rootFolderId,
                }),
            );
            givenTree({}, { [rootFolderId]: tooManyFiles });

            // Act
            const collecting = collectPublicFolderFiles(rootFolderId);

            // Assert
            await expect(collecting).rejects.toBeInstanceOf(
                FolderDownloadLimitExceededError,
            );
            expect(findSizesByIdsMock).not.toHaveBeenCalled();
        });

        it("throws when the files exceed the total size the download allows", async () => {
            // Arrange
            givenTree(
                {},
                {
                    [rootFolderId]: [
                        {
                            documentId: "doc-1",
                            name: "huge.bin",
                            parentFolderId: rootFolderId,
                        },
                    ],
                },
            );
            findSizesByIdsMock.mockResolvedValue(
                new Map([["doc-1", MaxPublicFolderDownloadTotalBytes + 1]]),
            );

            // Act
            const collecting = collectPublicFolderFiles(rootFolderId);

            // Assert
            await expect(collecting).rejects.toThrow(
                `Folder download exceeds the maximum of ${MaxPublicFolderDownloadTotalBytes} bytes`,
            );
        });
    });
});
