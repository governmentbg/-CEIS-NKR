import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { NewsArticle } from "../../domain/news-article";

const {
    writeLogMock,
    prepareCurrentUserOperationLogMock,
    validateForAttachMock,
    getPublicDocumentUrlMock,
    dispatchManyMock,
    findByIdMock,
    lockContentByIdMock,
    updateMock,
    cleanupMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    validateForAttachMock: vi.fn(),
    getPublicDocumentUrlMock: vi.fn(),
    dispatchManyMock: vi.fn(),
    findByIdMock: vi.fn(),
    lockContentByIdMock: vi.fn(),
    updateMock: vi.fn(),
    cleanupMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: prepareCurrentUserOperationLogMock,
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        validateForAttach: validateForAttachMock,
        getPublicDocumentUrl: getPublicDocumentUrlMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: { dispatchMany: dispatchManyMock },
}));

vi.mock("../../infrastructure/news-article-repository", () => ({
    newsArticleRepository: {
        findById: findByIdMock,
        lockContentById: lockContentByIdMock,
        update: updateMock,
    },
}));

vi.mock(
    "../../application/cleanup-unreferenced-news-article-documents",
    () => ({
        cleanupUnreferencedNewsArticleDocuments: cleanupMock,
    }),
);

const { updateNewsArticleUseCase } = await import(
    "../../application/update-news-article/update-news-article"
);

const authorUserId = createUuid();
const thumbnailImageId = createUuid();
const thumbnailImageUrl = "https://cdn.example/news/thumbnail.png";

function draftArticle(): NewsArticle {
    return NewsArticle.createDraft(authorUserId);
}

function input(
    overrides: Partial<Parameters<typeof updateNewsArticleUseCase>[0]> = {},
) {
    const article = draftArticle();
    return {
        id: article.id,
        title: "Обява",
        htmlContent: "<p>Съдържание</p>",
        isPublic: false,
        thumbnailImageId: null,
        actorUserId: authorUserId,
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    getPublicDocumentUrlMock.mockReturnValue(thumbnailImageUrl);
    dispatchManyMock.mockResolvedValue(undefined);
    cleanupMock.mockResolvedValue(undefined);
    updateMock.mockResolvedValue(undefined);
    lockContentByIdMock.mockResolvedValue(undefined);
});

describe("updateNewsArticleUseCase", () => {
    describe("success", () => {
        it("saves the edited article, dispatches its events, logs the update and cleans up unreferenced documents", async () => {
            // Arrange
            const article = draftArticle();
            findByIdMock.mockResolvedValue(article);
            const request = input({ id: article.id, title: "Обява" });

            // Act
            const result = await updateNewsArticleUseCase(request);

            // Assert
            expectSuccessResult(result);
            expect(findByIdMock).toHaveBeenCalledWith(article.id);
            expect(article.title).toBe(request.title);
            expect(lockContentByIdMock).toHaveBeenCalledWith(article.id);
            expect(updateMock).toHaveBeenCalledWith(article);
            expect(dispatchManyMock).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith({
                newsArticleId: article.id,
            });
            expect(cleanupMock).toHaveBeenCalledWith({
                newsArticleId: article.id,
                htmlContent: article.htmlContent,
                thumbnailImageId: null,
            });
        });

        it("validates the thumbnail for the article and stores its public URL", async () => {
            // Arrange
            const article = draftArticle();
            findByIdMock.mockResolvedValue(article);
            validateForAttachMock.mockResolvedValue(
                success({ id: thumbnailImageId }),
            );

            // Act
            const result = await updateNewsArticleUseCase(
                input({ id: article.id, thumbnailImageId }),
            );

            // Assert
            expectSuccessResult(result);
            expect(validateForAttachMock).toHaveBeenCalledWith({
                documentId: thumbnailImageId,
                scopeId: article.id,
            });
            expect(getPublicDocumentUrlMock).toHaveBeenCalledWith({
                id: thumbnailImageId,
            });
            expect(article.thumbnailImageUrl).toBe(thumbnailImageUrl);
            expect(article.thumbnailImageId).toBe(thumbnailImageId);
        });
    });

    describe("failure", () => {
        it("reports not found when the article does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);
            const request = input();

            // Act
            const result = await updateNewsArticleUseCase(request);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(str.news.update.notFound);
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the thumbnail validation failure without saving", async () => {
            // Arrange
            const article = draftArticle();
            findByIdMock.mockResolvedValue(article);
            const rejected = failure({
                kind: failureKind.validation,
                messageKeyword: "document.invalid",
            });
            validateForAttachMock.mockResolvedValue(rejected);

            // Act
            const result = await updateNewsArticleUseCase(
                input({ id: article.id, thumbnailImageId }),
            );

            // Assert
            expect(result).toBe(rejected);
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the content validation failure without saving when the title is empty", async () => {
            // Arrange
            const article = draftArticle();
            findByIdMock.mockResolvedValue(article);

            // Act
            const result = await updateNewsArticleUseCase(
                input({ id: article.id, title: "   " }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(lockContentByIdMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
            expect(cleanupMock).not.toHaveBeenCalled();
        });

        it("returns the thumbnail revalidation failure under the content lock without saving", async () => {
            // Arrange
            const article = draftArticle();
            findByIdMock.mockResolvedValue(article);
            const revalidationFailure = failure({
                kind: failureKind.state,
                messageKeyword: "document.notAttachable",
            });
            validateForAttachMock
                .mockResolvedValueOnce(success({ id: thumbnailImageId }))
                .mockResolvedValueOnce(revalidationFailure);

            // Act
            const result = await updateNewsArticleUseCase(
                input({ id: article.id, thumbnailImageId }),
            );

            // Assert
            expect(result).toBe(revalidationFailure);
            expect(lockContentByIdMock).toHaveBeenCalledWith(article.id);
            expect(updateMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(cleanupMock).not.toHaveBeenCalled();
        });
    });
});
