import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { findUniquePublicContentItemMock } = vi.hoisted(() => ({
    findUniquePublicContentItemMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({
        publicContentItem: { findUnique: findUniquePublicContentItemMock },
    }),
}));

const { publicContentReadOnlyRepository } = await import(
    "../../infrastructure/public-content-read-only-repository"
);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("publicContentReadOnlyRepository", () => {
    describe("success", () => {
        it("returns the name and visibility of the item with the given id", async () => {
            // Arrange
            const publicContentItemId = createUuid();
            const row = { name: "Guidance", isPublic: true };
            findUniquePublicContentItemMock.mockResolvedValue(row);

            // Act
            const item =
                await publicContentReadOnlyRepository.getNameById(
                    publicContentItemId,
                );

            // Assert
            expect(findUniquePublicContentItemMock).toHaveBeenCalledWith({
                select: { name: true, isPublic: true },
                where: { id: publicContentItemId },
            });
            expect(item).toEqual(row);
        });
    });
});
