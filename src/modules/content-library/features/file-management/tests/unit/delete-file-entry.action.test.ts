import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { revalidatePathMock, canManageFileEntryByIdMock, deleteFileEntryMock } =
    vi.hoisted(() => ({
        revalidatePathMock: vi.fn(),
        canManageFileEntryByIdMock: vi.fn(),
        deleteFileEntryMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFileEntryById: canManageFileEntryByIdMock,
    },
}));

vi.mock("../../application/delete-file-entry/delete-file-entry", () => ({
    deleteFileEntry: deleteFileEntryMock,
}));

import { deleteFileEntryAction } from "../../application/delete-file-entry/delete-file-entry.action";

const concedentOrganizationId = createUuid();
const fileEntryId = createUuid();
const fileEntry = { id: fileEntryId };

beforeEach(() => {
    vi.clearAllMocks();
    canManageFileEntryByIdMock.mockResolvedValue(fileEntry);
});

describe("deleteFileEntryAction", () => {
    describe("success", () => {
        it("deletes the authorized file entry and revalidates the concedent's file management page", async () => {
            // Arrange
            deleteFileEntryMock.mockResolvedValue(success());

            // Act
            const result = await deleteFileEntryAction({
                concedentOrganizationId,
                fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageFileEntryByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                fileEntryId,
            );
            expect(deleteFileEntryMock).toHaveBeenCalledWith({ fileEntry });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/file-management`,
            );
        });

        it("revalidates the admin file management page for a system-scope request", async () => {
            // Arrange
            deleteFileEntryMock.mockResolvedValue(success());

            // Act
            await deleteFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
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
            const invalidFileEntryId = "not-a-uuid";

            // Act
            const result = await deleteFileEntryAction({
                concedentOrganizationId,
                fileEntryId: invalidFileEntryId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageFileEntryByIdMock).not.toHaveBeenCalled();
            expect(deleteFileEntryMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.notFound,
                messageKeyword: str.contentLibrary.errors.fileNotFound,
            });
            deleteFileEntryMock.mockResolvedValue(rejection);

            // Act
            const result = await deleteFileEntryAction({
                concedentOrganizationId,
                fileEntryId,
            });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
