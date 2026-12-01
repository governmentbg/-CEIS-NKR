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
    canManageFileEntryByIdMock,
    changeFileVisibilityMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    canManageFileEntryByIdMock: vi.fn(),
    changeFileVisibilityMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFileEntryById: canManageFileEntryByIdMock,
    },
}));

vi.mock(
    "../../application/change-file-visibility/change-file-visibility",
    () => ({
        changeFileVisibility: changeFileVisibilityMock,
    }),
);

import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";

const fileEntry = { id: createUuid() };
const concedentOrganizationId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    canManageFileEntryByIdMock.mockResolvedValue(fileEntry);
});

describe("changeFileVisibilityAction", () => {
    describe("success", () => {
        it("changes the visibility of the file and revalidates the concedent's file management page", async () => {
            // Arrange
            const fileEntryId = fileEntry.id;
            const input = {
                concedentOrganizationId,
                fileEntryId,
                isPublic: true,
            };
            changeFileVisibilityMock.mockResolvedValue(success());

            // Act
            const result = await changeFileVisibilityAction(input);

            // Assert
            expectSuccessResult(result);
            expect(canManageFileEntryByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                fileEntryId,
            );
            expect(changeFileVisibilityMock).toHaveBeenCalledWith({
                fileEntry,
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
                fileEntryId: fileEntry.id,
                isPublic: false,
            };
            changeFileVisibilityMock.mockResolvedValue(success());

            // Act
            await changeFileVisibilityAction(input);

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
                fileEntryId: "not-a-uuid",
                isPublic: true,
            };

            // Act
            const result = await changeFileVisibilityAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageFileEntryByIdMock).not.toHaveBeenCalled();
            expect(changeFileVisibilityMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const input = {
                concedentOrganizationId,
                fileEntryId: fileEntry.id,
                isPublic: true,
            };
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.contentLibrary.errors
                        .fileVisibilityRequiresPublicParentFolder,
            });
            changeFileVisibilityMock.mockResolvedValue(rejection);

            // Act
            const result = await changeFileVisibilityAction(input);

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
