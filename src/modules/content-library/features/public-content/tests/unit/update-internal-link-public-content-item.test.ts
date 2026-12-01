import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { PublicContentItem } from "../../domain/public-content-item";
import { PublicContentItemType } from "../../domain/public-content-item-type";

const {
    findPublicContentItemByIdMock,
    updatePublicContentItemMock,
    getFolderMock,
    getFileEntryMock,
} = vi.hoisted(() => ({
    findPublicContentItemByIdMock: vi.fn(),
    updatePublicContentItemMock: vi.fn(),
    getFolderMock: vi.fn(),
    getFileEntryMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { publicContent: "publicContent" },
    applicationLogOperationType: { updatePublicContentItem: "update" },
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock("../../infrastructure/public-content-item-repository", () => ({
    publicContentItemRepository: {
        findById: findPublicContentItemByIdMock,
        update: updatePublicContentItemMock,
    },
}));
vi.mock("../../../file-management", () => ({
    getFolder: getFolderMock,
    getFileEntry: getFileEntryMock,
}));

const { updateInternalLinkPublicContentItemUseCase } = await import(
    "../../application/update-internal-link-public-content-item/update-internal-link-public-content-item"
);

const publicContentItemId = createUuid();
const folderId = createUuid();
const fileEntryId = createUuid();

function buildFolderLink(): PublicContentItem {
    const result = PublicContentItem.create({
        type: PublicContentItemType.InternalFolderLink,
        name: "Folder link",
        isPublic: true,
        folderId,
    });
    if (!result.isSuccess) {
        throw new Error("Expected a valid folder link fixture.");
    }
    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateInternalLinkPublicContentItemUseCase", () => {
    describe("failure", () => {
        it("reports a file target that does not exist", async () => {
            // Arrange
            findPublicContentItemByIdMock.mockResolvedValue(buildFolderLink());
            getFileEntryMock.mockResolvedValue(null);
            const input = {
                publicContentItemId,
                name: "File link",
                targetType: "file",
                targetId: fileEntryId,
                isPublic: true,
            } as const;

            // Act
            const result =
                await updateInternalLinkPublicContentItemUseCase(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.fileNotFound,
            );
            expect(result.error.resource).toBe(fileEntryId);
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
        });

        it("returns the domain failure for a blank name without persisting", async () => {
            // Arrange
            findPublicContentItemByIdMock.mockResolvedValue(buildFolderLink());
            getFolderMock.mockResolvedValue({
                id: folderId,
                name: "Folder",
                isPublic: true,
                parentFolderId: null,
            });
            const input = {
                publicContentItemId,
                name: "   ",
                targetType: "folder",
                targetId: folderId,
                isPublic: true,
            } as const;

            // Act
            const result =
                await updateInternalLinkPublicContentItemUseCase(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
        });
    });
});
