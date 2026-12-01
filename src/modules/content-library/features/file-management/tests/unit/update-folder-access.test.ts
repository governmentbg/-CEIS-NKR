import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    findAccessesByFolderIdsMock,
    findFoldersByParentIdsMock,
    findByConcedentOrganizationIdMock,
    createRootFoldersMock,
    addRootFolderEntryMock,
    grantAccessForFolderIdsMock,
    revokeAccessForFolderIdsMock,
    writeLogMock,
} = vi.hoisted(() => ({
    findAccessesByFolderIdsMock: vi.fn(),
    findFoldersByParentIdsMock: vi.fn(),
    findByConcedentOrganizationIdMock: vi.fn(),
    createRootFoldersMock: vi.fn(),
    addRootFolderEntryMock: vi.fn(),
    grantAccessForFolderIdsMock: vi.fn(),
    revokeAccessForFolderIdsMock: vi.fn(),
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

vi.mock("../../infrastructure/file-management-read-only-repository", () => ({
    fileManagementReadOnlyRepository: {
        findAccessesByFolderIds: findAccessesByFolderIdsMock,
        findFoldersByParentIds: findFoldersByParentIdsMock,
    },
}));

vi.mock("../../infrastructure/concedent-root-folders-repository", () => ({
    concedentRootFoldersRepository: {
        findByConcedentOrganizationId: findByConcedentOrganizationIdMock,
        create: createRootFoldersMock,
        addFolderEntry: addRootFolderEntryMock,
        removeFolderEntry: vi.fn(),
    },
}));

vi.mock("../../infrastructure/folder-repository", () => ({
    folderRepository: {
        grantAccessForFolderIds: grantAccessForFolderIdsMock,
        revokeAccessForFolderIds: revokeAccessForFolderIdsMock,
    },
}));

import { failureKind } from "@/building-blocks/domain/result";
import { updateFolderAccess } from "../../application/update-folder-access/update-folder-access";
import { Folder } from "../../domain/folder";
import { FolderType } from "../../domain/folder-type";

const parentFolderId = createUuid();
const accessGivenBy = createUuid();

function buildFolder(
    parentId: string | null,
    grantedOrganizationIds: readonly string[] = [],
): Folder {
    const result = Folder.create({
        name: "Contracts",
        parentFolderId: parentId,
        type: FolderType.dynamic,
    });
    expectSuccessResult(result);
    const folder = result.value;
    for (const organizationId of grantedOrganizationIds) {
        folder.grantAccess(organizationId, accessGivenBy);
    }

    return folder;
}

beforeEach(() => {
    vi.clearAllMocks();
    findAccessesByFolderIdsMock.mockResolvedValue([]);
    findFoldersByParentIdsMock.mockResolvedValue([]);
    findByConcedentOrganizationIdMock.mockResolvedValue(null);
});

describe("updateFolderAccess", () => {
    describe("success", () => {
        it("grants a new organization access to the folder and registers it as a root entry of that organization", async () => {
            // Arrange
            const folder = buildFolder(null);
            const organizationId = createUuid();

            // Act
            const result = await updateFolderAccess({
                folder,
                organizationIds: [organizationId],
                accessGivenBy,
            });

            // Assert
            expectSuccessResult(result);
            expect(grantAccessForFolderIdsMock).toHaveBeenCalledWith(
                [folder.id],
                organizationId,
                accessGivenBy,
            );
            expect(createRootFoldersMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    concedentOrganizationId: organizationId,
                }),
            );
            expect(writeLogMock).toHaveBeenCalledWith({
                folderId: folder.id,
                grantedOrganizationIds: [organizationId],
                revokedOrganizationIds: [],
            });
        });

        it("keeps the access unchanged when the requested organizations already match", async () => {
            // Arrange
            const organizationId = createUuid();
            const folder = buildFolder(null, [organizationId]);

            // Act
            const result = await updateFolderAccess({
                folder,
                organizationIds: [organizationId],
                accessGivenBy,
            });

            // Assert
            expectSuccessResult(result);
            expect(grantAccessForFolderIdsMock).not.toHaveBeenCalled();
            expect(revokeAccessForFolderIdsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses to revoke an organization that still reaches the folder through its parent", async () => {
            // Arrange
            const organizationId = createUuid();
            const folder = buildFolder(parentFolderId, [organizationId]);
            findAccessesByFolderIdsMock.mockResolvedValue([
                { folderId: parentFolderId, organizationId },
            ]);

            // Act
            const result = await updateFolderAccess({
                folder,
                organizationIds: [],
                accessGivenBy,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.folderAccessGrantedByParent,
            );
            expect(revokeAccessForFolderIdsMock).not.toHaveBeenCalled();
            expect(grantAccessForFolderIdsMock).not.toHaveBeenCalled();
        });

        it("returns the state failure without persisting when access to a system folder is revoked", async () => {
            // Arrange
            const organizationId = createUuid();
            const systemFolderResult = Folder.create({
                name: "Ministry",
                parentFolderId: null,
                type: FolderType.system,
                organizationId,
            });
            expectSuccessResult(systemFolderResult);
            const folder = systemFolderResult.value;

            // Act
            const result = await updateFolderAccess({
                folder,
                organizationIds: [],
                accessGivenBy,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.systemFolderAccessCannotBeUpdated,
            );
            expect(
                folder.accesses.map((access) => access.organizationId),
            ).toEqual([organizationId]);
            expect(revokeAccessForFolderIdsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("returns the grant failure without persisting when an organization id is invalid", async () => {
            // Arrange
            const folder = buildFolder(null);

            // Act
            const result = await updateFolderAccess({
                folder,
                organizationIds: ["not-a-uuid"],
                accessGivenBy,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["organizationId"]],
            });
            expect(grantAccessForFolderIdsMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
