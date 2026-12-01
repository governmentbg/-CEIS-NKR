import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const {
    findByIdMock,
    lockContentByIdMock,
    findIdsByScopeIdMock,
    deleteByIdMock,
    loggerErrorMock,
} = vi.hoisted(() => ({
    findByIdMock: vi.fn(),
    lockContentByIdMock: vi.fn(),
    findIdsByScopeIdMock: vi.fn(),
    deleteByIdMock: vi.fn(),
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

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: loggerErrorMock },
}));

vi.mock("../../infrastructure/news-article-repository", () => ({
    newsArticleRepository: {
        findById: findByIdMock,
        lockContentById: lockContentByIdMock,
    },
}));

const { cleanupUnreferencedNewsArticleDocuments } = await import(
    "../../application/cleanup-unreferenced-news-article-documents"
);

const newsArticleId = createUuid();
const referencedDocumentId = createUuid();
const orphanDocumentId = createUuid();
const htmlContent = `<p><img src="/news/documents/${referencedDocumentId}" /></p>`;

beforeEach(() => {
    vi.clearAllMocks();
    findIdsByScopeIdMock.mockResolvedValue([
        referencedDocumentId,
        orphanDocumentId,
    ]);
    deleteByIdMock.mockResolvedValue(undefined);
    lockContentByIdMock.mockResolvedValue({
        htmlContent,
        thumbnailImageId: null,
    });
});

describe("cleanupUnreferencedNewsArticleDocuments", () => {
    describe("success", () => {
        it("deletes only the documents the article's content no longer references", async () => {
            // Arrange
            const olderThan = new Date("2026-01-01T00:00:00.000Z");

            // Act
            await cleanupUnreferencedNewsArticleDocuments({
                newsArticleId,
                htmlContent,
                thumbnailImageId: null,
                olderThan,
            });

            // Assert
            expect(findIdsByScopeIdMock).toHaveBeenCalledWith(
                newsArticleId,
                olderThan,
            );
            expect(lockContentByIdMock).toHaveBeenCalledTimes(1);
            expect(lockContentByIdMock).toHaveBeenCalledWith(newsArticleId);
            expect(deleteByIdMock).toHaveBeenCalledTimes(1);
            expect(deleteByIdMock).toHaveBeenCalledWith(orphanDocumentId);
        });

        it("loads the article's current content when the caller does not supply it", async () => {
            // Arrange
            findByIdMock.mockResolvedValue({
                htmlContent,
                thumbnailImageId: null,
            });

            // Act
            await cleanupUnreferencedNewsArticleDocuments({ newsArticleId });

            // Assert
            expect(findByIdMock).toHaveBeenCalledWith(newsArticleId);
            expect(deleteByIdMock).toHaveBeenCalledWith(orphanDocumentId);
        });

        it("does nothing when the article no longer exists", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            await cleanupUnreferencedNewsArticleDocuments({ newsArticleId });

            // Assert
            expect(findIdsByScopeIdMock).not.toHaveBeenCalled();
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("keeps a document that the locked content references by the time it is checked", async () => {
            // Arrange
            lockContentByIdMock.mockResolvedValue({
                htmlContent,
                thumbnailImageId: orphanDocumentId,
            });

            // Act
            await cleanupUnreferencedNewsArticleDocuments({
                newsArticleId,
                htmlContent,
                thumbnailImageId: null,
            });

            // Assert
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("skips a document whose article disappeared before its content lock", async () => {
            // Arrange
            lockContentByIdMock.mockResolvedValue(null);

            // Act
            await cleanupUnreferencedNewsArticleDocuments({
                newsArticleId,
                htmlContent,
                thumbnailImageId: null,
            });

            // Assert
            expect(deleteByIdMock).not.toHaveBeenCalled();
            expect(loggerErrorMock).not.toHaveBeenCalled();
        });

        it("logs and stops when the documents of the article cannot be listed", async () => {
            // Arrange
            const lookupError = new Error("blob storage unavailable");
            findIdsByScopeIdMock.mockRejectedValue(lookupError);

            // Act
            await cleanupUnreferencedNewsArticleDocuments({
                newsArticleId,
                htmlContent,
                thumbnailImageId: null,
            });

            // Assert
            expect(loggerErrorMock).toHaveBeenCalledWith(
                lookupError,
                "news.article.cleanup-lookup-failed",
                { newsArticleId },
            );
            expect(deleteByIdMock).not.toHaveBeenCalled();
        });

        it("logs and continues when deleting one document fails", async () => {
            // Arrange
            const deleteError = new Error("delete failed");
            deleteByIdMock.mockRejectedValue(deleteError);

            // Act
            await cleanupUnreferencedNewsArticleDocuments({
                newsArticleId,
                htmlContent,
                thumbnailImageId: null,
            });

            // Assert
            expect(deleteByIdMock).toHaveBeenCalledWith(orphanDocumentId);
            expect(loggerErrorMock).toHaveBeenCalledWith(
                deleteError,
                "news.article.cleanup-unreferenced-document-failed",
                { documentId: orphanDocumentId, newsArticleId },
            );
        });
    });
});
