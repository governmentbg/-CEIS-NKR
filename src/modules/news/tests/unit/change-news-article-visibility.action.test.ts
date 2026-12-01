import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import { authorizationPermissions } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    revalidatePathMock,
    getRequiredCurrentUserContextMock,
    requirePermissionsMock,
    changeVisibilityUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    getRequiredCurrentUserContextMock: vi.fn(),
    requirePermissionsMock: vi.fn(),
    changeVisibilityUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

vi.mock("@/building-blocks/infrastructure/authorization", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/authorization")
    >()),
    authorizationService: {
        getRequiredCurrentUserContext: getRequiredCurrentUserContextMock,
        requirePermissions: requirePermissionsMock,
    },
}));

vi.mock(
    "../../application/change-news-article-visibility/change-news-article-visibility",
    () => ({
        changeNewsArticleVisibilityUseCase: changeVisibilityUseCaseMock,
    }),
);

const { changeNewsArticleVisibilityAction } = await import(
    "../../application/change-news-article-visibility/change-news-article-visibility.action"
);

const actorUserId = createUuid();
const newsArticleId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    getRequiredCurrentUserContextMock.mockResolvedValue({ id: actorUserId });
    requirePermissionsMock.mockResolvedValue(undefined);
});

describe("changeNewsArticleVisibilityAction", () => {
    describe("success", () => {
        it("changes the visibility as the current user and revalidates the news admin page", async () => {
            // Arrange
            const changed = success();
            changeVisibilityUseCaseMock.mockResolvedValue(changed);

            // Act
            const result = await changeNewsArticleVisibilityAction({
                id: newsArticleId,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            expect(requirePermissionsMock).toHaveBeenCalledWith({
                permissions: {
                    news: [authorizationPermissions.news.manageAll],
                },
            });
            expect(changeVisibilityUseCaseMock).toHaveBeenCalledWith({
                id: newsArticleId,
                isPublic: true,
                actorUserId,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith("/admin/news");
            expect(result).toBe(changed);
        });
    });

    describe("failure", () => {
        it("rejects a caller without the news permission before changing anything", async () => {
            // Arrange
            const forbidden = new Error("forbidden");
            requirePermissionsMock.mockRejectedValue(forbidden);

            // Act
            const change = changeNewsArticleVisibilityAction({
                id: newsArticleId,
                isPublic: true,
            });

            // Assert
            await expect(change).rejects.toBe(forbidden);
            expect(changeVisibilityUseCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("rejects a malformed article id before changing anything", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await changeNewsArticleVisibilityAction({
                id: malformedId,
                isPublic: true,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(changeVisibilityUseCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
