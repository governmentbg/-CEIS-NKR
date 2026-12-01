import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { PublicContentItem } from "../../domain/public-content-item";
import { PublicContentItemType } from "../../domain/public-content-item-type";

const { findPublicContentItemByIdMock, updatePublicContentItemMock } =
    vi.hoisted(() => ({
        findPublicContentItemByIdMock: vi.fn(),
        updatePublicContentItemMock: vi.fn(),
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

const { updateExternalLinkPublicContentItemUseCase } = await import(
    "../../application/update-external-link-public-content-item/update-external-link-public-content-item"
);

const publicContentItemId = createUuid();
const input = {
    publicContentItemId,
    name: "Ministry portal",
    externalUrl: "https://example.com/portal",
    isPublic: true,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateExternalLinkPublicContentItemUseCase", () => {
    describe("failure", () => {
        it("reports an item that does not exist", async () => {
            // Arrange
            findPublicContentItemByIdMock.mockResolvedValue(null);

            // Act
            const result =
                await updateExternalLinkPublicContentItemUseCase(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.publicContentItemNotFound,
            );
            expect(result.error.resource).toBe(publicContentItemId);
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
        });

        it("returns the domain failure for a blank name without persisting", async () => {
            // Arrange
            const externalLink = PublicContentItem.create({
                type: PublicContentItemType.ExternalLink,
                name: "Ministry portal",
                isPublic: true,
                externalUrl: "https://example.com/portal",
            });
            if (!externalLink.isSuccess) {
                throw new Error("Expected a valid external link fixture.");
            }
            findPublicContentItemByIdMock.mockResolvedValue(externalLink.value);

            // Act
            const result = await updateExternalLinkPublicContentItemUseCase({
                ...input,
                name: "   ",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
        });

        it("reports an item of another type as not found", async () => {
            // Arrange
            const pageItem = PublicContentItem.create({
                type: PublicContentItemType.Page,
                name: "Guidance",
                isPublic: true,
                pageId: createUuid(),
            });
            if (!pageItem.isSuccess) {
                throw new Error("Expected a valid page item fixture.");
            }
            findPublicContentItemByIdMock.mockResolvedValue(pageItem.value);

            // Act
            const result =
                await updateExternalLinkPublicContentItemUseCase(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(updatePublicContentItemMock).not.toHaveBeenCalled();
        });
    });
});
