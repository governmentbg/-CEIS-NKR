import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { expectSuccessResult } from "@/tests/default-assertions";

const {
    findFoldersByParentIdMock,
    findFileEntriesByFolderIdMock,
    findFoldersByIdsMock,
    findFolderIdsWithAccessMock,
    findAccessesByFolderIdsMock,
    findConcedentRootFoldersMock,
    findFolderByIdMock,
    findPublicContentReferencedIdsMock,
} = vi.hoisted(() => ({
    findFoldersByParentIdMock: vi.fn(),
    findFileEntriesByFolderIdMock: vi.fn(),
    findFoldersByIdsMock: vi.fn(),
    findFolderIdsWithAccessMock: vi.fn(),
    findAccessesByFolderIdsMock: vi.fn(),
    findConcedentRootFoldersMock: vi.fn(),
    findFolderByIdMock: vi.fn(),
    findPublicContentReferencedIdsMock: vi.fn(),
}));

vi.mock(
    "../../../public-content/application/find-public-content-referenced-ids/find-public-content-referenced-ids",
    () => ({
        findPublicContentReferencedIds: findPublicContentReferencedIdsMock,
    }),
);

vi.mock("../../infrastructure/file-management-read-only-repository", () => ({
    fileManagementReadOnlyRepository: {
        findFoldersByParentId: findFoldersByParentIdMock,
        findFileEntriesByFolderId: findFileEntriesByFolderIdMock,
        findFoldersByIds: findFoldersByIdsMock,
        findFolderIdsWithAccess: findFolderIdsWithAccessMock,
        findAccessesByFolderIds: findAccessesByFolderIdsMock,
    },
}));

vi.mock("../../infrastructure/concedent-root-folders-repository", () => ({
    concedentRootFoldersRepository: {
        findByConcedentOrganizationId: findConcedentRootFoldersMock,
    },
}));

vi.mock("../../infrastructure/folder-repository", () => ({
    folderRepository: {
        findById: findFolderByIdMock,
    },
}));

import { getFolderContent } from "../../application/get-folder-content/get-folder-content";
import { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";

function buildDynamicFolder(parentFolderId: string | null): Folder {
    const result = Folder.create({
        name: "Contracts",
        parentFolderId,
        type: FolderType.dynamic,
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
    findFoldersByParentIdMock.mockResolvedValue([]);
    findFileEntriesByFolderIdMock.mockResolvedValue([]);
    findFoldersByIdsMock.mockResolvedValue([]);
    findFolderIdsWithAccessMock.mockResolvedValue([]);
    findAccessesByFolderIdsMock.mockResolvedValue([]);
    findConcedentRootFoldersMock.mockResolvedValue(null);
    findPublicContentReferencedIdsMock.mockResolvedValue({
        folderIds: [],
        fileEntryIds: [],
    });
});

describe("getFolderContent", () => {
    describe("success", () => {
        it("lists no root folders for a concedent that has none yet", async () => {
            // Arrange
            const concedentOrganizationId = createUuid();

            // Act
            const result = await getFolderContent({
                concedentOrganizationId,
                parentFolderId: null,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.folders).toEqual([]);
            expect(findFolderIdsWithAccessMock).toHaveBeenCalledWith(
                [],
                concedentOrganizationId,
            );
        });

        it("lists the organizations granted access to the current folder for the system-admin view", async () => {
            // Arrange
            const folder = buildDynamicFolder(null);
            const organizationId = createUuid();
            folder.grantAccess(organizationId, null);
            findFolderByIdMock.mockResolvedValue(folder);

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.currentFolder?.accessOrganizationIds).toEqual([
                organizationId,
            ]);
            expect(result.value.path).toEqual([]);
        });

        it("stops the breadcrumb at the folder when its parent cannot be found", async () => {
            // Arrange
            const folder = buildDynamicFolder(createUuid());
            findFolderByIdMock.mockImplementation(async (folderId: string) =>
                folderId === folder.id ? folder : null,
            );

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.path).toEqual([]);
            expect(result.value.currentFolder?.id).toBe(folder.id);
            expect(findFolderByIdMock).toHaveBeenLastCalledWith(
                folder.parentFolderId,
            );
        });
    });
});
