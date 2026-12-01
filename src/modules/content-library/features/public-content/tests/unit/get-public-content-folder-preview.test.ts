import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { PublicContentItem } from "../../domain/public-content-item";
import { PublicContentItemType } from "../../domain/public-content-item-type";

const {
    findPublicContentItemMock,
    getFolderMock,
    getPublicFolderChildrenMock,
} = vi.hoisted(() => ({
    findPublicContentItemMock: vi.fn(),
    getFolderMock: vi.fn(),
    getPublicFolderChildrenMock: vi.fn(),
}));

vi.mock("../../infrastructure/public-content-read-only-repository", () => ({
    publicContentReadOnlyRepository: { findById: findPublicContentItemMock },
}));
vi.mock("../../../file-management", () => ({
    getFolder: getFolderMock,
    getPublicFolderChildren: getPublicFolderChildrenMock,
}));

const { getPublicContentFolderPreview } = await import(
    "../../application/get-public-content-folder-preview/get-public-content-folder-preview"
);

const publicContentItemId = createUuid();
const rootFolderId = createUuid();

function buildFolderLinkItem(): PublicContentItem {
    const result = PublicContentItem.create({
        type: PublicContentItemType.InternalFolderLink,
        name: "Folder link",
        isPublic: true,
        folderId: rootFolderId,
    });
    if (!result.isSuccess) {
        throw new Error("Expected a valid folder link fixture.");
    }
    return result.value;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getPublicContentFolderPreview", () => {
    describe("success", () => {
        it("returns null when the linked root folder no longer exists", async () => {
            // Arrange
            findPublicContentItemMock.mockResolvedValue(buildFolderLinkItem());
            getFolderMock.mockResolvedValue(null);

            // Act
            const preview = await getPublicContentFolderPreview({
                publicContentItemId,
                folderId: null,
            });

            // Assert
            expect(getFolderMock).toHaveBeenCalledWith(rootFolderId);
            expect(preview).toBeNull();
            expect(getPublicFolderChildrenMock).not.toHaveBeenCalled();
        });

        it("returns null when the requested folder is not part of the linked root", async () => {
            // Arrange
            const targetFolderId = createUuid();
            findPublicContentItemMock.mockResolvedValue(buildFolderLinkItem());
            getFolderMock.mockResolvedValue({
                id: targetFolderId,
                name: "Outside",
                isPublic: true,
                parentFolderId: null,
            });

            // Act
            const preview = await getPublicContentFolderPreview({
                publicContentItemId,
                folderId: targetFolderId,
            });

            // Assert
            expect(preview).toBeNull();
            expect(getPublicFolderChildrenMock).not.toHaveBeenCalled();
        });
    });
});
