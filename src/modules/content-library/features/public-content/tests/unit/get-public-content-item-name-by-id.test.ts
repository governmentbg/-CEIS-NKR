import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { getNameByIdMock } = vi.hoisted(() => ({ getNameByIdMock: vi.fn() }));

vi.mock("../../infrastructure/public-content-read-only-repository", () => ({
    publicContentReadOnlyRepository: { getNameById: getNameByIdMock },
}));

const { getPublicContentItemNameById } = await import(
    "../../application/get-public-content-item-name-by-id/get-public-content-item-name-by-id"
);

const publicContentItemId = createUuid();
const publicItem = { name: "Guidance", isPublic: true };
const nonPublicItem = { name: "Internal draft", isPublic: false };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getPublicContentItemNameById", () => {
    describe("success", () => {
        it("returns the name of an item when no view restriction is requested", async () => {
            // Arrange
            getNameByIdMock.mockResolvedValue(nonPublicItem);

            // Act
            const name =
                await getPublicContentItemNameById(publicContentItemId);

            // Assert
            expect(getNameByIdMock).toHaveBeenCalledWith(publicContentItemId);
            expect(name).toBe(nonPublicItem.name);
        });

        it("returns the name of a public item in the public view", async () => {
            // Arrange
            getNameByIdMock.mockResolvedValue(publicItem);

            // Act
            const name = await getPublicContentItemNameById(
                publicContentItemId,
                { isPublicView: true },
            );

            // Assert
            expect(name).toBe(publicItem.name);
        });

        it("returns null for a non-public item in the public view", async () => {
            // Arrange
            getNameByIdMock.mockResolvedValue(nonPublicItem);

            // Act
            const name = await getPublicContentItemNameById(
                publicContentItemId,
                { isPublicView: true },
            );

            // Assert
            expect(name).toBeNull();
        });

        it("returns null when the item does not exist", async () => {
            // Arrange
            getNameByIdMock.mockResolvedValue(null);

            // Act
            const name =
                await getPublicContentItemNameById(publicContentItemId);

            // Assert
            expect(getNameByIdMock).toHaveBeenCalledWith(publicContentItemId);
            expect(name).toBeNull();
        });
    });
});
