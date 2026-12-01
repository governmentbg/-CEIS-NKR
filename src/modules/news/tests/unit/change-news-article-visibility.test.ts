import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { NewsArticle } from "../../domain/news-article";

const {
    writeLogMock,
    prepareCurrentUserOperationLogMock,
    findByIdMock,
    updateMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    findByIdMock: vi.fn(),
    updateMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: prepareCurrentUserOperationLogMock,
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("../../infrastructure/news-article-repository", () => ({
    newsArticleRepository: {
        findById: findByIdMock,
        update: updateMock,
    },
}));

const { changeNewsArticleVisibilityUseCase } = await import(
    "../../application/change-news-article-visibility/change-news-article-visibility"
);

const actorUserId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    updateMock.mockResolvedValue(undefined);
});

describe("changeNewsArticleVisibilityUseCase", () => {
    describe("success", () => {
        it("publishes the article, stamps the publisher, saves it and logs the change", async () => {
            // Arrange
            const article = NewsArticle.createDraft(actorUserId);
            findByIdMock.mockResolvedValue(article);

            // Act
            const result = await changeNewsArticleVisibilityUseCase({
                id: article.id,
                isPublic: true,
                actorUserId,
            });

            // Assert
            expectSuccessResult(result);
            expect(findByIdMock).toHaveBeenCalledWith(article.id);
            expect(article.isPublic).toBe(true);
            expect(article.publishedByUserId).toBe(actorUserId);
            expect(updateMock).toHaveBeenCalledWith(article);
            expect(writeLogMock).toHaveBeenCalledWith({
                newsArticleId: article.id,
                isPublic: true,
            });
        });
    });

    describe("failure", () => {
        it("returns the refusal of the article without saving when the visibility change is refused", async () => {
            // Arrange
            const article = NewsArticle.createDraft(actorUserId);
            findByIdMock.mockResolvedValue(article);
            const refusal = failure({
                kind: failureKind.state,
                messageKeyword: str.core.validation.invalid,
            });
            vi.spyOn(article, "setPublic").mockReturnValue(refusal);

            // Act
            const result = await changeNewsArticleVisibilityUseCase({
                id: article.id,
                isPublic: true,
                actorUserId,
            });

            // Assert
            expect(result).toBe(refusal);
            expect(updateMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("reports not found when the article does not exist, without saving", async () => {
            // Arrange
            const id = createUuid();
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await changeNewsArticleVisibilityUseCase({
                id,
                isPublic: true,
                actorUserId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(str.news.errors.notFound);
            expect(result.error.resource).toBe(id);
            expect(updateMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
