import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const {
    deleteIfUnlinkedMock,
    findUnlinkedOlderThanMock,
    findAllLinkedMock,
    findIdsByScopeIdMock,
    deleteDocumentByIdMock,
    logErrorMock,
    cleanupUnreferencedPageDocumentsMock,
} = vi.hoisted(() => ({
    deleteIfUnlinkedMock: vi.fn(),
    findUnlinkedOlderThanMock: vi.fn(),
    findAllLinkedMock: vi.fn(),
    findIdsByScopeIdMock: vi.fn(),
    deleteDocumentByIdMock: vi.fn(),
    logErrorMock: vi.fn(),
    cleanupUnreferencedPageDocumentsMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        findIdsByScopeId: findIdsByScopeIdMock,
        deleteById: deleteDocumentByIdMock,
    },
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { error: logErrorMock },
}));
vi.mock("../../infrastructure/content-page-repository", () => ({
    contentPageRepository: {
        deleteIfUnlinked: deleteIfUnlinkedMock,
        findUnlinkedOlderThan: findUnlinkedOlderThanMock,
        findAllLinked: findAllLinkedMock,
    },
}));
vi.mock("../../application/cleanup-unreferenced-page-documents", () => ({
    cleanupUnreferencedPageDocuments: cleanupUnreferencedPageDocumentsMock,
}));

const { sweepPageDocuments } = await import(
    "../../application/sweep-page-documents"
);

const now = new Date("2026-10-14T12:00:00.000Z");
const graceCutoff = new Date("2026-10-13T12:00:00.000Z");
const draftId = createUuid();
const secondDraftId = createUuid();
const documentId = createUuid();
const secondDocumentId = createUuid();
const linkedPageId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);
    findUnlinkedOlderThanMock.mockResolvedValue([]);
    findAllLinkedMock.mockResolvedValue([]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("sweepPageDocuments", () => {
    describe("success", () => {
        it("deletes abandoned drafts older than the default grace period with their documents", async () => {
            // Arrange
            findUnlinkedOlderThanMock.mockResolvedValue([{ id: draftId }]);
            findIdsByScopeIdMock.mockResolvedValue([
                documentId,
                secondDocumentId,
            ]);
            deleteIfUnlinkedMock.mockResolvedValue(true);

            // Act
            const summary = await sweepPageDocuments();

            // Assert
            expect(findUnlinkedOlderThanMock).toHaveBeenCalledWith(graceCutoff);
            expect(deleteIfUnlinkedMock).toHaveBeenCalledWith(draftId);
            expect(deleteDocumentByIdMock).toHaveBeenCalledWith(documentId);
            expect(deleteDocumentByIdMock).toHaveBeenCalledWith(
                secondDocumentId,
            );
            expect(summary).toEqual({
                deletedDraftCount: 1,
                sweptLinkedPageCount: 0,
            });
        });

        it("skips a draft that got linked before its delete and keeps its documents", async () => {
            // Arrange
            findUnlinkedOlderThanMock.mockResolvedValue([{ id: draftId }]);
            findIdsByScopeIdMock.mockResolvedValue([documentId]);
            deleteIfUnlinkedMock.mockResolvedValue(false);

            // Act
            const summary = await sweepPageDocuments();

            // Assert
            expect(deleteDocumentByIdMock).not.toHaveBeenCalled();
            expect(summary.deletedDraftCount).toBe(0);
        });

        it("logs a failed draft document lookup and moves on to the next draft", async () => {
            // Arrange
            const lookupError = new Error("lookup failed");
            findUnlinkedOlderThanMock.mockResolvedValue([
                { id: draftId },
                { id: secondDraftId },
            ]);
            findIdsByScopeIdMock
                .mockRejectedValueOnce(lookupError)
                .mockResolvedValueOnce([documentId]);
            deleteIfUnlinkedMock.mockResolvedValue(true);

            // Act
            const summary = await sweepPageDocuments();

            // Assert
            expect(logErrorMock).toHaveBeenCalledWith(
                lookupError,
                "public-content.page.cleanup-draft-lookup-failed",
                { pageId: draftId },
            );
            expect(deleteIfUnlinkedMock).not.toHaveBeenCalledWith(draftId);
            expect(deleteIfUnlinkedMock).toHaveBeenCalledWith(secondDraftId);
            expect(summary.deletedDraftCount).toBe(1);
        });

        it("logs a failed draft delete and moves on without deleting its documents", async () => {
            // Arrange
            const deleteError = new Error("delete failed");
            findUnlinkedOlderThanMock.mockResolvedValue([{ id: draftId }]);
            findIdsByScopeIdMock.mockResolvedValue([documentId]);
            deleteIfUnlinkedMock.mockRejectedValue(deleteError);

            // Act
            const summary = await sweepPageDocuments();

            // Assert
            expect(logErrorMock).toHaveBeenCalledWith(
                deleteError,
                "public-content.page.cleanup-draft-delete-failed",
                { pageId: draftId },
            );
            expect(deleteDocumentByIdMock).not.toHaveBeenCalled();
            expect(summary.deletedDraftCount).toBe(0);
        });

        it("logs a failed document delete and still deletes the remaining documents", async () => {
            // Arrange
            const documentDeleteError = new Error("blob delete failed");
            findUnlinkedOlderThanMock.mockResolvedValue([{ id: draftId }]);
            findIdsByScopeIdMock.mockResolvedValue([
                documentId,
                secondDocumentId,
            ]);
            deleteIfUnlinkedMock.mockResolvedValue(true);
            deleteDocumentByIdMock
                .mockRejectedValueOnce(documentDeleteError)
                .mockResolvedValueOnce(undefined);

            // Act
            const summary = await sweepPageDocuments();

            // Assert
            expect(logErrorMock).toHaveBeenCalledWith(
                documentDeleteError,
                "public-content.page.cleanup-draft-document-failed",
                { documentId, pageId: draftId },
            );
            expect(deleteDocumentByIdMock).toHaveBeenCalledWith(
                secondDocumentId,
            );
            expect(summary.deletedDraftCount).toBe(1);
        });

        it("re-checks every linked page against its content older than the grace period", async () => {
            // Arrange
            findAllLinkedMock.mockResolvedValue([{ id: linkedPageId }]);

            // Act
            const summary = await sweepPageDocuments();

            // Assert
            expect(cleanupUnreferencedPageDocumentsMock).toHaveBeenCalledWith({
                pageId: linkedPageId,
                olderThan: graceCutoff,
            });
            expect(summary.sweptLinkedPageCount).toBe(1);
        });
    });
});
