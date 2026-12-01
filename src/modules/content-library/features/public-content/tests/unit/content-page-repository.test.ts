import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { queryRawMock } = vi.hoisted(() => ({ queryRawMock: vi.fn() }));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    getDatabaseClient: () => ({ $queryRaw: queryRawMock }),
}));

const { contentPageRepository } = await import(
    "../../infrastructure/content-page-repository"
);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("contentPageRepository.lockHtmlContentById", () => {
    describe("success", () => {
        it("returns the locked html content of the page", async () => {
            // Arrange
            const contentPageId = createUuid();
            const htmlContent = "<p>Locked</p>";
            queryRawMock.mockResolvedValue([{ htmlContent }]);

            // Act
            const locked =
                await contentPageRepository.lockHtmlContentById(contentPageId);

            // Assert
            expect(locked).toBe(htmlContent);
        });

        it("returns null when the page no longer exists", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([]);

            // Act
            const locked = await contentPageRepository.lockHtmlContentById(
                createUuid(),
            );

            // Assert
            expect(locked).toBeNull();
        });
    });
});
