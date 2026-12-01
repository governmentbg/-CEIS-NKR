import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";

const {
    getConcedentOrganizationNameAndTypeMock,
    findRootFoldersMock,
    findSystemFolderByIdsMock,
    updateFolderMock,
} = vi.hoisted(() => ({
    getConcedentOrganizationNameAndTypeMock: vi.fn(),
    findRootFoldersMock: vi.fn(),
    findSystemFolderByIdsMock: vi.fn(),
    updateFolderMock: vi.fn(),
}));

vi.mock("@/modules/core/contract", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/modules/core/contract")>()),
    getConcedentOrganizationNameAndType:
        getConcedentOrganizationNameAndTypeMock,
}));

vi.mock("../../infrastructure/concedent-root-folders-repository", () => ({
    concedentRootFoldersRepository: {
        findByConcedentOrganizationId: findRootFoldersMock,
    },
}));

vi.mock("../../infrastructure/folder-repository", () => ({
    folderRepository: {
        findSystemFolderByIds: findSystemFolderByIdsMock,
        update: updateFolderMock,
    },
}));

import { ConcedentUpdatedRenameRootFolder } from "../../application/domain-event-handlers/concedent-updated-rename-root-folder";

const organizationId = createUuid();
const rootFolderId = createUuid();

type HandleInput = Parameters<
    typeof ConcedentUpdatedRenameRootFolder.handle
>[0];

function buildEvent(): HandleInput {
    return { payload: { organizationId } } as unknown as HandleInput;
}

function buildRootFolder(): Folder {
    return new Folder({
        id: rootFolderId,
        name: "Old name",
        parentFolderId: null,
        type: FolderType.system,
        isPublic: true,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    getConcedentOrganizationNameAndTypeMock.mockResolvedValue({
        organizationName: "Varna Municipality",
    });
    findRootFoldersMock.mockResolvedValue({
        entries: [{ folderId: rootFolderId }],
    });
    findSystemFolderByIdsMock.mockResolvedValue(buildRootFolder());
});

describe("ConcedentUpdatedRenameRootFolder", () => {
    describe("success", () => {
        it("renames the concedent's system root folder to the concedent's new name and persists it", async () => {
            // Arrange
            const rootFolder = buildRootFolder();
            findSystemFolderByIdsMock.mockResolvedValue(rootFolder);

            // Act
            await ConcedentUpdatedRenameRootFolder.handle(buildEvent());

            // Assert
            expect(findSystemFolderByIdsMock).toHaveBeenCalledWith([
                rootFolderId,
            ]);
            expect(rootFolder.name).toBe("Varna Municipality");
            expect(updateFolderMock).toHaveBeenCalledWith(rootFolder);
        });
    });

    describe("failure", () => {
        it("throws when the concedent does not exist", async () => {
            // Arrange
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue(null);

            // Act
            const handling = ConcedentUpdatedRenameRootFolder.handle(
                buildEvent(),
            );

            // Assert
            await expect(handling).rejects.toThrow(
                `No concedent found for organization ${organizationId}; cannot rename root folder.`,
            );
            expect(updateFolderMock).not.toHaveBeenCalled();
        });

        it("throws when the concedent has no root folder registered", async () => {
            // Arrange
            findRootFoldersMock.mockResolvedValue({ entries: [] });

            // Act
            const handling = ConcedentUpdatedRenameRootFolder.handle(
                buildEvent(),
            );

            // Assert
            await expect(handling).rejects.toThrow(
                `No root folder registered for concedent organization ${organizationId}; cannot rename.`,
            );
            expect(findSystemFolderByIdsMock).not.toHaveBeenCalled();
        });

        it("throws when none of the registered root folders is a system folder", async () => {
            // Arrange
            findSystemFolderByIdsMock.mockResolvedValue(null);

            // Act
            const handling = ConcedentUpdatedRenameRootFolder.handle(
                buildEvent(),
            );

            // Assert
            await expect(handling).rejects.toThrow(
                `Root folder for concedent organization ${organizationId} was not found.`,
            );
            expect(updateFolderMock).not.toHaveBeenCalled();
        });

        it("throws without persisting when the concedent's name cannot be a folder name", async () => {
            // Arrange
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue({
                organizationName: "",
            });

            // Act
            const handling = ConcedentUpdatedRenameRootFolder.handle(
                buildEvent(),
            );

            // Assert
            await expect(handling).rejects.toThrow(
                `Failed to rename root folder ${rootFolderId} for concedent organization ${organizationId}`,
            );
            expect(updateFolderMock).not.toHaveBeenCalled();
        });
    });
});
