import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { PublicContentItemType } from "../../domain/public-content-item-type";

const { createPublicContentItemMock, writeLogMock } = vi.hoisted(() => ({
    createPublicContentItemMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { publicContent: "publicContent" },
    applicationLogOperationType: { createPublicContentItem: "create" },
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));
vi.mock("../../infrastructure/public-content-item-repository", () => ({
    publicContentItemRepository: { create: createPublicContentItemMock },
}));

const { createPublicContentItemUseCase } = await import(
    "../../application/create-public-content-item/create-public-content-item"
);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("createPublicContentItemUseCase", () => {
    describe("failure", () => {
        it("returns the domain validation failure without persisting the item", async () => {
            // Arrange
            const input = {
                type: PublicContentItemType.ExternalLink,
                name: "",
                isPublic: true,
                externalUrl: "https://example.com",
            } as const;

            // Act
            const result = await createPublicContentItemUseCase(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"]],
            });
            expect(createPublicContentItemMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
