import { beforeEach, describe, expect, it, vi } from "vitest";
import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    revalidatePathMock,
    canManageFolderByIdMock,
    getRequiredCurrentUserContextMock,
    updateFolderAccessMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageFolderByIdMock: vi.fn(),
    getRequiredCurrentUserContextMock: vi.fn(),
    updateFolderAccessMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authorization")
        >()),
        authorizationService: {
            getRequiredCurrentUserContext: getRequiredCurrentUserContextMock,
        },
    }),
);

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFolderById: canManageFolderByIdMock,
    },
}));

vi.mock("../../application/update-folder-access/update-folder-access", () => ({
    updateFolderAccess: updateFolderAccessMock,
}));

import { updateFolderAccessAction } from "../../application/update-folder-access/update-folder-access.action";

const folderId = createUuid();
const organizationIds = [createUuid(), createUuid()];
const currentUserId = createUuid();
const folder = { id: folderId };

beforeEach(() => {
    vi.clearAllMocks();
    canManageFolderByIdMock.mockResolvedValue(folder);
    getRequiredCurrentUserContextMock.mockResolvedValue({ id: currentUserId });
});

describe("updateFolderAccessAction", () => {
    describe("success", () => {
        it("updates the access of the folder on behalf of the current user and revalidates the admin page", async () => {
            // Arrange
            updateFolderAccessMock.mockResolvedValue(success());

            // Act
            const result = await updateFolderAccessAction({
                folderId,
                organizationIds,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageFolderByIdMock).toHaveBeenCalledWith(
                null,
                folderId,
            );
            expect(updateFolderAccessMock).toHaveBeenCalledWith({
                folder,
                organizationIds,
                accessGivenBy: currentUserId,
            });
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
            const result = await updateFolderAccessAction({
                folderId: invalidFolderId,
                organizationIds,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageFolderByIdMock).not.toHaveBeenCalled();
            expect(updateFolderAccessMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors.systemFolderCannotBeDeleted,
            });
            updateFolderAccessMock.mockResolvedValue(rejection);

            // Act
            const result = await updateFolderAccessAction({
                folderId,
                organizationIds,
            });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
