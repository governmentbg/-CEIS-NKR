import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        findIdsByScopeId: vi.fn(),
        deleteById: vi.fn(),
    },
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: vi.fn() },
}));
vi.mock("../../infrastructure/content-page-repository", () => ({
    contentPageRepository: {
        findById: vi.fn(),
        lockHtmlContentById: vi.fn(),
    },
}));

import { documentService } from "@/building-blocks/document";
import { logger } from "@/building-blocks/infrastructure/logging";
import { cleanupUnreferencedPageDocuments } from "../../application/cleanup-unreferenced-page-documents";
import { contentPageRepository } from "../../infrastructure/content-page-repository";

const findIdsByScopeId = vi.mocked(documentService.findIdsByScopeId);
const deleteById = vi.mocked(documentService.deleteById);
const logError = vi.mocked(logger.error);
const findContentPageById = vi.mocked(contentPageRepository.findById);
const lockHtmlContentById = vi.mocked(
    contentPageRepository.lockHtmlContentById,
);

const pageId = "11111111-1111-7111-8111-111111111111";
const firstDocumentId = "22222222-2222-7222-8222-222222222222";
const secondDocumentId = "33333333-3333-7333-8333-333333333333";

function imageHtml(documentId: string): string {
    return `<img src="/public-content/documents/${documentId}" alt="">`;
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("cleanupUnreferencedPageDocuments", () => {
    describe("success", () => {
        it("skips the document lookup when the page no longer exists", async () => {
            // Arrange
            findContentPageById.mockResolvedValue(null);

            // Act
            await cleanupUnreferencedPageDocuments({ pageId });

            // Assert
            expect(findContentPageById).toHaveBeenCalledWith(pageId);
            expect(findIdsByScopeId).not.toHaveBeenCalled();
            expect(deleteById).not.toHaveBeenCalled();
        });

        it("logs a failed document lookup and deletes nothing", async () => {
            // Arrange
            const lookupError = new Error("document lookup failed");
            findIdsByScopeId.mockRejectedValue(lookupError);

            // Act
            await cleanupUnreferencedPageDocuments({ pageId, htmlContent: "" });

            // Assert
            expect(logError).toHaveBeenCalledWith(
                lookupError,
                "public-content.page.cleanup-lookup-failed",
                { pageId },
            );
            expect(deleteById).not.toHaveBeenCalled();
        });

        it("skips the delete when the page is gone by the locked re-check", async () => {
            // Arrange
            findIdsByScopeId.mockResolvedValue([firstDocumentId]);
            lockHtmlContentById.mockResolvedValue(null);

            // Act
            await cleanupUnreferencedPageDocuments({ pageId, htmlContent: "" });

            // Assert
            expect(lockHtmlContentById).toHaveBeenCalledWith(pageId);
            expect(deleteById).not.toHaveBeenCalled();
        });

        it("keeps a document that a concurrent save referenced before the locked re-check", async () => {
            // Arrange
            findIdsByScopeId.mockResolvedValue([firstDocumentId]);
            lockHtmlContentById.mockResolvedValue(imageHtml(firstDocumentId));

            // Act
            await cleanupUnreferencedPageDocuments({ pageId, htmlContent: "" });

            // Assert
            expect(lockHtmlContentById).toHaveBeenCalledWith(pageId);
            expect(deleteById).not.toHaveBeenCalled();
        });

        it("logs a failed delete and still deletes the next unreferenced document", async () => {
            // Arrange
            const deleteError = new Error("delete failed");
            findIdsByScopeId.mockResolvedValue([
                firstDocumentId,
                secondDocumentId,
            ]);
            lockHtmlContentById.mockResolvedValue("");
            deleteById.mockRejectedValueOnce(deleteError);

            // Act
            await cleanupUnreferencedPageDocuments({ pageId, htmlContent: "" });

            // Assert
            expect(logError).toHaveBeenCalledTimes(1);
            expect(logError).toHaveBeenCalledWith(
                deleteError,
                "public-content.page.cleanup-unreferenced-document-failed",
                { documentId: firstDocumentId, pageId },
            );
            expect(deleteById).toHaveBeenNthCalledWith(1, firstDocumentId);
            expect(deleteById).toHaveBeenNthCalledWith(2, secondDocumentId);
        });
    });
});
