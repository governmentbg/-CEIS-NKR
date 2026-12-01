import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { folderRepositoryUpdateMock, writeLogMock } = vi.hoisted(() => ({
    folderRepositoryUpdateMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
    }),
);

vi.mock("../../infrastructure/folder-repository", () => ({
    folderRepository: {
        update: folderRepositoryUpdateMock,
    },
}));

import { renameFolder } from "../../application/rename-folder/rename-folder";
import { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";

function buildFolder(type: FolderType = FolderType.dynamic): Folder {
    const result = Folder.create({
        name: "Contracts",
        parentFolderId: null,
        type,
        organizationId: type === FolderType.system ? createUuid() : undefined,
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("renameFolder", () => {
    describe("success", () => {
        it("renames the folder and logs the rename", async () => {
            // Arrange
            const folder = buildFolder();
            const name = "Agreements";

            // Act
            const result = await renameFolder({ folder, name });

            // Assert
            expectSuccessResult(result);
            expect(folder.name).toBe(name);
            expect(folderRepositoryUpdateMock).toHaveBeenCalledWith(folder);
            expect(writeLogMock).toHaveBeenCalledWith({
                folderId: folder.id,
                name,
            });
        });
    });

    describe("failure", () => {
        it("refuses to rename a system folder", async () => {
            // Arrange
            const folder = buildFolder(FolderType.system);

            // Act
            const result = await renameFolder({
                folder,
                name: "Renamed",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.systemFolderCannotBeRenamed,
            );
            expect(folderRepositoryUpdateMock).not.toHaveBeenCalled();
        });

        it("returns the rename failure without persisting when the name is blank", async () => {
            // Arrange
            const folder = buildFolder();

            // Act
            const result = await renameFolder({ folder, name: "" });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(folderRepositoryUpdateMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
