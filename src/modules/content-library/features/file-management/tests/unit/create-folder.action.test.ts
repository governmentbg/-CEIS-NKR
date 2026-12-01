import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { revalidatePathMock, canManageParentFolderMock, createFolderMock } =
    vi.hoisted(() => ({
        revalidatePathMock: vi.fn(),
        canManageParentFolderMock: vi.fn(),
        createFolderMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageParentFolder: canManageParentFolderMock,
    },
}));

vi.mock("../../application/create-folder/create-folder", () => ({
    createFolder: createFolderMock,
}));

import { createFolderAction } from "../../application/create-folder/create-folder.action";

const concedentOrganizationId = createUuid();
const parentFolderId = createUuid();
const parentFolder = { id: parentFolderId };
const name = "Contracts";

function buildInput() {
    return { concedentOrganizationId, name, parentFolderId };
}

beforeEach(() => {
    vi.clearAllMocks();
    canManageParentFolderMock.mockResolvedValue(parentFolder);
});

describe("createFolderAction", () => {
    describe("success", () => {
        it("creates the folder under the authorized parent and revalidates the concedent's file management page", async () => {
            // Arrange
            const created = { id: createUuid() };
            createFolderMock.mockResolvedValue(success(created));

            // Act
            const result = await createFolderAction(buildInput());

            // Assert
            expectSuccessResult(result);
            expect(canManageParentFolderMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                parentFolderId,
            );
            expect(createFolderMock).toHaveBeenCalledWith({
                concedentOrganizationId,
                name,
                parentFolder,
                parentFolderId,
            });
            expect(result.value).toBe(created);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/file-management`,
            );
        });

        it("revalidates the admin file management page for a system-scope request", async () => {
            // Arrange
            createFolderMock.mockResolvedValue(success({ id: createUuid() }));

            // Act
            await createFolderAction({
                ...buildInput(),
                concedentOrganizationId: null,
                parentFolderId: null,
            });

            // Assert
            expect(revalidatePathMock).toHaveBeenCalledWith(
                "/admin/file-management",
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without creating the folder when the input is invalid", async () => {
            // Arrange
            const input = { ...buildInput(), name: "" };

            // Act
            const result = await createFolderAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageParentFolderMock).not.toHaveBeenCalled();
            expect(createFolderMock).not.toHaveBeenCalled();
        });

        it("rejects a concedent root folder with a required error on the parent folder", async () => {
            // Arrange
            const input = { ...buildInput(), parentFolderId: null };

            // Act
            const result = await createFolderAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["parentFolderId"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                str.core.validation.required,
            );
            expect(canManageParentFolderMock).not.toHaveBeenCalled();
            expect(createFolderMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors.systemFolderCannotBeDeleted,
            });
            createFolderMock.mockResolvedValue(rejection);

            // Act
            const result = await createFolderAction(buildInput());

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
