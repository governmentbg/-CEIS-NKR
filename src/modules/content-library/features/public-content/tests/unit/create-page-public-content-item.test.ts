import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { ContentPage } from "../../domain/content-page";
import { PublicContentItemType } from "../../domain/public-content-item-type";

const {
    findContentPageByIdMock,
    updateContentPageMock,
    createPublicContentItemMock,
    writeLogMock,
    cleanupUnreferencedPageDocumentsMock,
} = vi.hoisted(() => ({
    findContentPageByIdMock: vi.fn(),
    updateContentPageMock: vi.fn(),
    createPublicContentItemMock: vi.fn(),
    writeLogMock: vi.fn(),
    cleanupUnreferencedPageDocumentsMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { publicContent: "publicContent" },
    applicationLogOperationType: { createPublicContentItem: "create" },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));
vi.mock("../../infrastructure/content-page-repository", () => ({
    contentPageRepository: {
        findById: findContentPageByIdMock,
        update: updateContentPageMock,
    },
}));
vi.mock("../../infrastructure/public-content-item-repository", () => ({
    publicContentItemRepository: { create: createPublicContentItemMock },
}));
vi.mock("../../application/cleanup-unreferenced-page-documents", () => ({
    cleanupUnreferencedPageDocuments: cleanupUnreferencedPageDocumentsMock,
}));

const { createPagePublicContentItemUseCase } = await import(
    "../../application/create-page-public-content-item/create-page-public-content-item"
);

const pageId = createUuid();
const input = {
    type: PublicContentItemType.Page,
    name: "Guidance",
    pageId,
    htmlContent: "<p>Guidance</p>",
    isPublic: true,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createPagePublicContentItemUseCase", () => {
    describe("failure", () => {
        it("reports a page that does not exist without creating the item", async () => {
            // Arrange
            findContentPageByIdMock.mockResolvedValue(null);

            // Act
            const result = await createPagePublicContentItemUseCase(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.publicContentItemNotFound,
            );
            expect(result.error.resource).toBe(pageId);
            expect(updateContentPageMock).not.toHaveBeenCalled();
            expect(createPublicContentItemMock).not.toHaveBeenCalled();
        });

        it("returns the domain failure for a blank name without creating the item", async () => {
            // Arrange
            const contentPage = ContentPage.create({
                htmlContent: "<p>Guidance</p>",
            });
            if (!contentPage.isSuccess) {
                throw new Error("Expected a valid content page fixture.");
            }
            findContentPageByIdMock.mockResolvedValue(contentPage.value);

            // Act
            const result = await createPagePublicContentItemUseCase({
                ...input,
                name: "   ",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(createPublicContentItemMock).not.toHaveBeenCalled();
            expect(cleanupUnreferencedPageDocumentsMock).not.toHaveBeenCalled();
        });

        it("returns the page content failure when the html exceeds the maximum length", async () => {
            // Arrange
            const contentPage = ContentPage.create({
                htmlContent: "<p>Guidance</p>",
            });
            if (!contentPage.isSuccess) {
                throw new Error("Expected a valid content page fixture.");
            }
            findContentPageByIdMock.mockResolvedValue(contentPage.value);
            const oversizedHtml = "a".repeat(100_001);

            // Act
            const result = await createPagePublicContentItemUseCase({
                ...input,
                htmlContent: oversizedHtml,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["htmlContent"]],
            });
            expect(updateContentPageMock).not.toHaveBeenCalled();
            expect(createPublicContentItemMock).not.toHaveBeenCalled();
            expect(cleanupUnreferencedPageDocumentsMock).not.toHaveBeenCalled();
        });
    });
});
