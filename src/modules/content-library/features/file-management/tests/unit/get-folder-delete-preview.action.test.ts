import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { canManageFolderByIdMock, getFolderDeletePreviewMock } = vi.hoisted(
    () => ({
        canManageFolderByIdMock: vi.fn(),
        getFolderDeletePreviewMock: vi.fn(),
    }),
);

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFolderById: canManageFolderByIdMock,
    },
}));

vi.mock(
    "../../application/get-folder-delete-preview/get-folder-delete-preview",
    () => ({
        getFolderDeletePreview: getFolderDeletePreviewMock,
    }),
);

import { getFolderDeletePreviewAction } from "../../application/get-folder-delete-preview/get-folder-delete-preview.action";

const concedentOrganizationId = createUuid();
const folderId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    canManageFolderByIdMock.mockResolvedValue({ id: folderId });
});

describe("getFolderDeletePreviewAction", () => {
    describe("success", () => {
        it("returns the delete preview of the authorized folder", async () => {
            // Arrange
            const preview = { folderCount: 2, fileCount: 5 };
            getFolderDeletePreviewMock.mockResolvedValue(preview);

            // Act
            const result = await getFolderDeletePreviewAction({
                concedentOrganizationId,
                folderId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(preview);
            expect(canManageFolderByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                folderId,
            );
            expect(getFolderDeletePreviewMock).toHaveBeenCalledWith(folderId);
        });
    });

    describe("failure", () => {
        it("returns the validation failure without authorizing when the input is invalid", async () => {
            // Arrange
            const invalidFolderId = "not-a-uuid";

            // Act
            const result = await getFolderDeletePreviewAction({
                concedentOrganizationId,
                folderId: invalidFolderId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageFolderByIdMock).not.toHaveBeenCalled();
            expect(getFolderDeletePreviewMock).not.toHaveBeenCalled();
        });
    });
});
