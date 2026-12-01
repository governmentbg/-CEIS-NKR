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
    changeFolderVisibilityMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageFolderByIdMock: vi.fn(),
    changeFolderVisibilityMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFolderById: canManageFolderByIdMock,
    },
}));

vi.mock(
    "../../application/change-folder-visibility/change-folder-visibility",
    () => ({
        changeFolderVisibility: changeFolderVisibilityMock,
    }),
);

import { changeFolderVisibilityAction } from "../../application/change-folder-visibility/change-folder-visibility.action";

const folder = { id: createUuid() };
const concedentOrganizationId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    canManageFolderByIdMock.mockResolvedValue(folder);
});

describe("changeFolderVisibilityAction", () => {
    describe("success", () => {
        it("changes the visibility of the folder and revalidates the concedent's file management page", async () => {
            // Arrange
            const input = {
                concedentOrganizationId,
                folderId: folder.id,
                isPublic: true,
            };
            changeFolderVisibilityMock.mockResolvedValue(success());

            // Act
            const result = await changeFolderVisibilityAction(input);

            // Assert
            expectSuccessResult(result);
            expect(canManageFolderByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                folder.id,
            );
            expect(changeFolderVisibilityMock).toHaveBeenCalledWith({
                folder,
                isPublic: true,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/file-management`,
            );
        });

        it("revalidates the admin file management page for a system-scope request", async () => {
            // Arrange
            const input = {
                concedentOrganizationId: null,
                folderId: folder.id,
                isPublic: false,
            };
            changeFolderVisibilityMock.mockResolvedValue(success());

            // Act
            await changeFolderVisibilityAction(input);

            // Assert
            expect(revalidatePathMock).toHaveBeenCalledWith(
                "/admin/file-management",
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without authorizing when the input is invalid", async () => {
            // Arrange
            const input = {
                concedentOrganizationId,
                folderId: "not-a-uuid",
                isPublic: true,
            };

            // Act
            const result = await changeFolderVisibilityAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageFolderByIdMock).not.toHaveBeenCalled();
            expect(changeFolderVisibilityMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const input = {
                concedentOrganizationId,
                folderId: folder.id,
                isPublic: true,
            };
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors.systemFolderCannotBeDeleted,
            });
            changeFolderVisibilityMock.mockResolvedValue(rejection);

            // Act
            const result = await changeFolderVisibilityAction(input);

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
