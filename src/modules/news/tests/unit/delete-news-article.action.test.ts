import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import { authorizationPermissions } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const { revalidatePathMock, requirePermissionsMock, deleteUseCaseMock } =
    vi.hoisted(() => ({
        revalidatePathMock: vi.fn(),
        requirePermissionsMock: vi.fn(),
        deleteUseCaseMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("@/building-blocks/infrastructure/authorization", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/authorization")
    >()),
    authorizationService: { requirePermissions: requirePermissionsMock },
}));

vi.mock("../../application/delete-news-article/delete-news-article", () => ({
    deleteNewsArticleUseCase: deleteUseCaseMock,
}));

const { deleteNewsArticleAction } = await import(
    "../../application/delete-news-article/delete-news-article.action"
);

const newsArticleId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    requirePermissionsMock.mockResolvedValue(undefined);
});

describe("deleteNewsArticleAction", () => {
    describe("success", () => {
        it("deletes the article and revalidates the news admin page", async () => {
            // Arrange
            const deleted = success();
            deleteUseCaseMock.mockResolvedValue(deleted);

            // Act
            const result = await deleteNewsArticleAction({ id: newsArticleId });

            // Assert
            expectSuccessResult(result);
            expect(requirePermissionsMock).toHaveBeenCalledWith({
                permissions: {
                    news: [authorizationPermissions.news.manageAll],
                },
            });
            expect(deleteUseCaseMock).toHaveBeenCalledWith({
                id: newsArticleId,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith("/admin/news");
            expect(result).toBe(deleted);
        });
    });

    describe("failure", () => {
        it("rejects a caller without the news permission before deleting anything", async () => {
            // Arrange
            const forbidden = new Error("forbidden");
            requirePermissionsMock.mockRejectedValue(forbidden);

            // Act
            const deletion = deleteNewsArticleAction({ id: newsArticleId });

            // Assert
            await expect(deletion).rejects.toBe(forbidden);
            expect(deleteUseCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("rejects a malformed article id before deleting anything", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await deleteNewsArticleAction({ id: malformedId });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(deleteUseCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
