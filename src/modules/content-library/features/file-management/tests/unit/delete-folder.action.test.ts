import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { revalidatePathMock, canManageFolderByIdMock, deleteFolderMock } =
    vi.hoisted(() => ({
        revalidatePathMock: vi.fn(),
        canManageFolderByIdMock: vi.fn(),
        deleteFolderMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFolderById: canManageFolderByIdMock,
    },
}));

vi.mock("../../application/delete-folder/delete-folder", () => ({
    deleteFolder: deleteFolderMock,
}));

import { deleteFolderAction } from "../../application/delete-folder/delete-folder.action";

const concedentOrganizationId = createUuid();
const folderId = createUuid();
const folder = { id: folderId };

beforeEach(() => {
    vi.clearAllMocks();
    canManageFolderByIdMock.mockResolvedValue(folder);
});

describe("deleteFolderAction", () => {
    describe("success", () => {
        it("deletes the authorized folder and revalidates the concedent's file management page", async () => {
            // Arrange
            deleteFolderMock.mockResolvedValue(success());

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId,
                folderId,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageFolderByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                folderId,
            );
            expect(deleteFolderMock).toHaveBeenCalledWith({ folder });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/file-management`,
            );
        });

        it("revalidates the admin file management page for a system-scope request", async () => {
            // Arrange
            deleteFolderMock.mockResolvedValue(success());

            // Act
            await deleteFolderAction({
                concedentOrganizationId: null,
                folderId,
            });

            // Assert
            expect(revalidatePathMock).toHaveBeenCalledWith(
                "/admin/file-management",
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without authorizing when the input is invalid", async () => {
            // Arrange
            const invalidFolderId = "not-a-uuid";

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId,
                folderId: invalidFolderId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageFolderByIdMock).not.toHaveBeenCalled();
            expect(deleteFolderMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors.systemFolderCannotBeDeleted,
            });
            deleteFolderMock.mockResolvedValue(rejection);

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId,
                folderId,
            });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
