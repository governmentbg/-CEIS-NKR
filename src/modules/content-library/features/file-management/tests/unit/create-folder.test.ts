import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { createFolderRepositoryMock, writeLogMock } = vi.hoisted(() => ({
    createFolderRepositoryMock: vi.fn(),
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
        create: createFolderRepositoryMock,
    },
}));

import { failureKind } from "@/building-blocks/domain/result";
import { createFolder } from "../../application/create-folder/create-folder";
import { Folder } from "../../domain/folder";
import type { FolderAccessProps } from "../../domain/folder-access";
import { FolderType } from "../../domain/folder-type";

const concedentOrganizationId = createUuid();
const parentFolderId = createUuid();

function buildSystemParentFolder(
    accesses: readonly FolderAccessProps[],
): Folder {
    return new Folder({
        id: parentFolderId,
        name: "Root",
        parentFolderId: null,
        type: FolderType.dynamic,
        isPublic: false,
        accesses,
    } as ConstructorParameters<typeof Folder>[0]);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createFolder", () => {
    describe("success", () => {
        it("creates a child folder that inherits the access of its parent", async () => {
            // Arrange
            const organizationId = createUuid();
            const parentFolder = buildSystemParentFolder([
                {
                    id: createUuid(),
                    folderId: parentFolderId,
                    organizationId,
                    accessGivenBy: null,
                    accessGivenAt: new Date(),
                } as unknown as FolderAccessProps,
            ]);

            // Act
            const result = await createFolder({
                concedentOrganizationId,
                name: "Contracts",
                parentFolder,
                parentFolderId,
            });

            // Assert
            expectSuccessResult(result);
            const [created] = createFolderRepositoryMock.mock.calls[0];
            expect(created.id).toBe(result.value.folderId);
            expect(
                created.accesses.map(
                    (access: { organizationId: string }) =>
                        access.organizationId,
                ),
            ).toEqual([organizationId]);
            expect(writeLogMock).toHaveBeenCalledWith({
                folderId: result.value.folderId,
                name: "Contracts",
                parentFolderId,
            });
        });

        it("creates a system root folder without any access", async () => {
            // Arrange
            const name = "Permits";

            // Act
            const result = await createFolder({
                concedentOrganizationId: null,
                name,
                parentFolder: null,
                parentFolderId: null,
            });

            // Assert
            expectSuccessResult(result);
            const [created] = createFolderRepositoryMock.mock.calls[0];
            expect(created.parentFolderId).toBeNull();
            expect(created.accesses).toEqual([]);
        });
    });

    describe("failure", () => {
        it("returns the validation failure without persisting when the name is blank", async () => {
            // Arrange
            const blankName = "";

            // Act
            const result = await createFolder({
                concedentOrganizationId,
                name: blankName,
                parentFolder: buildSystemParentFolder([]),
                parentFolderId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(createFolderRepositoryMock).not.toHaveBeenCalled();
        });

        it("returns the access failure when the parent's access cannot be inherited", async () => {
            // Arrange
            const parentFolder = buildSystemParentFolder([
                {
                    id: createUuid(),
                    folderId: parentFolderId,
                    organizationId: "not-a-uuid",
                    accessGivenBy: null,
                    accessGivenAt: new Date(),
                } as unknown as FolderAccessProps,
            ]);

            // Act
            const result = await createFolder({
                concedentOrganizationId,
                name: "Contracts",
                parentFolder,
                parentFolderId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["organizationId"]],
            });
            expect(createFolderRepositoryMock).not.toHaveBeenCalled();
        });
    });
});
