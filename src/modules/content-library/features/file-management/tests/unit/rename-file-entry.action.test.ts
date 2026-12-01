import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { revalidatePathMock, canManageFileEntryByIdMock, renameFileEntryMock } =
    vi.hoisted(() => ({
        revalidatePathMock: vi.fn(),
        canManageFileEntryByIdMock: vi.fn(),
        renameFileEntryMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFileEntryById: canManageFileEntryByIdMock,
    },
}));

vi.mock("../../application/rename-file-entry/rename-file-entry", () => ({
    renameFileEntry: renameFileEntryMock,
}));

import { renameFileEntryAction } from "../../application/rename-file-entry/rename-file-entry.action";

const concedentOrganizationId = createUuid();
const fileEntryId = createUuid();
const fileEntry = { id: fileEntryId };
const name = "Final annex.pdf";

beforeEach(() => {
    vi.clearAllMocks();
    canManageFileEntryByIdMock.mockResolvedValue(fileEntry);
});

describe("renameFileEntryAction", () => {
    describe("success", () => {
        it("renames the authorized file entry and revalidates the concedent's file management page", async () => {
            // Arrange
            renameFileEntryMock.mockResolvedValue(success());

            // Act
            const result = await renameFileEntryAction({
                concedentOrganizationId,
                fileEntryId,
                name,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageFileEntryByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                fileEntryId,
            );
            expect(renameFileEntryMock).toHaveBeenCalledWith({
                fileEntry,
                name,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/file-management`,
            );
        });

        it("revalidates the admin file management page for a system-scope request", async () => {
            // Arrange
            renameFileEntryMock.mockResolvedValue(success());

            // Act
            await renameFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
                name,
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
            const blankName = "";

            // Act
            const result = await renameFileEntryAction({
                concedentOrganizationId,
                fileEntryId,
                name: blankName,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageFileEntryByIdMock).not.toHaveBeenCalled();
            expect(renameFileEntryMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.notFound,
                messageKeyword: str.contentLibrary.errors.fileNotFound,
            });
            renameFileEntryMock.mockResolvedValue(rejection);

            // Act
            const result = await renameFileEntryAction({
                concedentOrganizationId,
                fileEntryId,
                name,
            });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
