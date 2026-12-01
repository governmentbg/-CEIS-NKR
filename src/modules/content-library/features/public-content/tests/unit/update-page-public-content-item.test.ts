import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { ContentPage } from "../../domain/content-page";
import { PublicContentItem } from "../../domain/public-content-item";
import { PublicContentItemType } from "../../domain/public-content-item-type";

const {
    findPublicContentItemByIdMock,
    updatePublicContentItemMock,
    findContentPageByIdMock,
    updateContentPageMock,
    writeLogMock,
    cleanupUnreferencedPageDocumentsMock,
} = vi.hoisted(() => ({
    findPublicContentItemByIdMock: vi.fn(),
    updatePublicContentItemMock: vi.fn(),
    findContentPageByIdMock: vi.fn(),
    updateContentPageMock: vi.fn(),
    writeLogMock: vi.fn(),
    cleanupUnreferencedPageDocumentsMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { publicContent: "publicContent" },
    applicationLogOperationType: { updatePublicContentItem: "update" },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));
vi.mock("../../infrastructure/public-content-item-repository", () => ({
    publicContentItemRepository: {
        findById: findPublicContentItemByIdMock,
        update: updatePublicContentItemMock,
    },
}));
vi.mock("../../infrastructure/content-page-repository", () => ({
    contentPageRepository: {
        findById: findContentPageByIdMock,
        update: updateContentPageMock,
    },
}));
vi.mock("../../application/cleanup-unreferenced-page-documents", () => ({
    cleanupUnreferencedPageDocuments: cleanupUnreferencedPageDocumentsMock,
}));

const { updatePagePublicContentItemUseCase } = await import(
    "../../application/update-page-public-content-item/update-page-public-content-item"
);

const publicContentItemId = createUuid();
const pageId = createUuid();

function buildPageItem(): PublicContentItem {
    const result = PublicContentItem.create({
        type: PublicContentItemType.Page,
        name: "Guidance",
        isPublic: true,
        pageId,
    });
    if (!result.isSuccess) {
        throw new Error("Expected a valid page item fixture.");
    }
    return result.value;
}

function buildContentPage(): ContentPage {
    const result = ContentPage.create({ htmlContent: "<p>Guidance</p>" });
    if (!result.isSuccess) {
        throw new Error("Expected a valid content page fixture.");
    }
    return result.value;
}

const input = {
    publicContentItemId,
    name: "Guidance",
    htmlContent: "<p>Updated</p>",
    isPublic: true,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updatePagePublicContentItemUseCase", () => {
    describe("failure", () => {
        it("reports a linked page that no longer exists", async () => {
            // Arrange
            findPublicContentItemByIdMock.mockResolvedValue(buildPageItem());
            findContentPageByIdMock.mockResolvedValue(null);

            // Act
            const result = await updatePagePublicContentItemUseCase(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.publicContentItemNotFound,
            );
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
            expect(updateContentPageMock).not.toHaveBeenCalled();
        });

        it("returns the rename failure for a blank name without persisting", async () => {
            // Arrange
            findPublicContentItemByIdMock.mockResolvedValue(buildPageItem());
            findContentPageByIdMock.mockResolvedValue(buildContentPage());

            // Act
            const result = await updatePagePublicContentItemUseCase({
                ...input,
                name: "   ",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
            expect(updateContentPageMock).not.toHaveBeenCalled();
        });

        it("returns the page content failure when the html exceeds the maximum length", async () => {
            // Arrange
            findPublicContentItemByIdMock.mockResolvedValue(buildPageItem());
            findContentPageByIdMock.mockResolvedValue(buildContentPage());

            // Act
            const result = await updatePagePublicContentItemUseCase({
                ...input,
                htmlContent: "a".repeat(100_001),
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["htmlContent"]],
            });
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
            expect(updateContentPageMock).not.toHaveBeenCalled();
            expect(cleanupUnreferencedPageDocumentsMock).not.toHaveBeenCalled();
        });
    });
});
