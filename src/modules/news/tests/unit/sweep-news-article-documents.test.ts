import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { NewsArticle } from "../../domain/news-article";

const {
    findDraftsOlderThanMock,
    deleteIfStillDraftMock,
    findAllPublishedMock,
    findIdsByScopeIdMock,
    deleteByIdMock,
    cleanupMock,
    loggerErrorMock,
} = vi.hoisted(() => ({
    findDraftsOlderThanMock: vi.fn(),
    deleteIfStillDraftMock: vi.fn(),
    findAllPublishedMock: vi.fn(),
    findIdsByScopeIdMock: vi.fn(),
    deleteByIdMock: vi.fn(),
    cleanupMock: vi.fn(),
    loggerErrorMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        findIdsByScopeId: findIdsByScopeIdMock,
        deleteById: deleteByIdMock,
    },
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: (operation: () => unknown) => operation(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/environment", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/environment")
    >()),
    getPositiveIntegerEnvironmentValue: () => undefined,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: loggerErrorMock },
}));

vi.mock("../../infrastructure/news-article-repository", () => ({
    newsArticleRepository: {
        findDraftsOlderThan: findDraftsOlderThanMock,
        deleteIfStillDraft: deleteIfStillDraftMock,
        findAllPublished: findAllPublishedMock,
    },
}));

vi.mock(
    "../../application/cleanup-unreferenced-news-article-documents",
    () => ({
        cleanupUnreferencedNewsArticleDocuments: cleanupMock,
    }),
);

const { sweepNewsArticleDocuments } = await import(
    "../../application/sweep-news-article-documents"
);

const now = new Date("2026-10-10T12:00:00.000Z");
const dayInMs = 24 * 60 * 60 * 1000;
const cutoff = new Date(now.getTime() - dayInMs);

function draft() {
    return NewsArticle.createDraft(createUuid());
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);
    findAllPublishedMock.mockResolvedValue([]);
    findIdsByScopeIdMock.mockResolvedValue([]);
    deleteIfStillDraftMock.mockResolvedValue(true);
    deleteByIdMock.mockResolvedValue(undefined);
    cleanupMock.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("sweepNewsArticleDocuments", () => {
    describe("success", () => {
        it("deletes abandoned drafts with their documents, then cleans up each published article", async () => {
            // Arrange
            const abandoned = draft();
            const documentId = createUuid();
            const published = { id: createUuid() };
            findDraftsOlderThanMock.mockResolvedValue([abandoned]);
            findIdsByScopeIdMock.mockResolvedValueOnce([documentId]);
            findAllPublishedMock.mockResolvedValue([published]);

            // Act
            const summary = await sweepNewsArticleDocuments();

            // Assert
            expect(findDraftsOlderThanMock).toHaveBeenCalledWith(cutoff);
            expect(deleteIfStillDraftMock).toHaveBeenCalledWith(abandoned.id);
            expect(deleteByIdMock).toHaveBeenCalledWith(documentId);
            expect(cleanupMock).toHaveBeenCalledWith({
                newsArticleId: published.id,
                olderThan: cutoff,
            });
            expect(summary).toEqual({
                deletedDraftCount: 1,
                sweptPublishedArticleCount: 1,
            });
        });

        it("does not count a draft that was submitted before its deletion", async () => {
            // Arrange
            findDraftsOlderThanMock.mockResolvedValue([draft()]);
            deleteIfStillDraftMock.mockResolvedValue(false);

            // Act
            const summary = await sweepNewsArticleDocuments();

            // Assert
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(summary).toEqual({
                deletedDraftCount: 0,
                sweptPublishedArticleCount: 0,
            });
        });

        it("logs and skips a draft whose documents cannot be listed", async () => {
            // Arrange
            const abandoned = draft();
            const lookupError = new Error("blob storage unavailable");
            findDraftsOlderThanMock.mockResolvedValue([abandoned]);
            findIdsByScopeIdMock.mockRejectedValue(lookupError);

            // Act
            const summary = await sweepNewsArticleDocuments();

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                lookupError,
                "news.article.cleanup-draft-lookup-failed",
                { newsArticleId: abandoned.id },
            );
            expect(deleteIfStillDraftMock).not.toHaveBeenCalled();
            expect(summary.deletedDraftCount).toBe(0);
        });

        it("logs and skips a draft whose deletion fails", async () => {
            // Arrange
            const abandoned = draft();
            const deleteError = new Error("database unavailable");
            findDraftsOlderThanMock.mockResolvedValue([abandoned]);
            deleteIfStillDraftMock.mockRejectedValue(deleteError);

            // Act
            const summary = await sweepNewsArticleDocuments();

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                deleteError,
                "news.article.cleanup-draft-delete-failed",
                { newsArticleId: abandoned.id },
            );
            expect(summary.deletedDraftCount).toBe(0);
        });
    });
});
