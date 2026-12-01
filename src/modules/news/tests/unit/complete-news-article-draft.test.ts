import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { NewsArticle } from "../../domain/news-article";

const {
    writeLogMock,
    prepareCurrentUserOperationLogMock,
    dispatchManyMock,
    findByIdMock,
    updateMock,
    cleanupMock,
} = vi.hoisted(() => ({
    writeLogMock: vi.fn(),
    prepareCurrentUserOperationLogMock: vi.fn(),
    dispatchManyMock: vi.fn(),
    findByIdMock: vi.fn(),
    updateMock: vi.fn(),
    cleanupMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (original) => ({
    ...(await original<typeof import("@/building-blocks/application-log")>()),
    prepareCurrentUserOperationLog: prepareCurrentUserOperationLogMock,
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        validateForAttach: vi.fn(),
        getPublicDocumentUrl: vi.fn(),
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
        update: updateMock,
    },
}));

vi.mock(
    "../../application/cleanup-unreferenced-news-article-documents",
    () => ({
        cleanupUnreferencedNewsArticleDocuments: cleanupMock,
    }),
);

const { completeNewsArticleDraftUseCase } = await import(
    "../../application/complete-news-article-draft/complete-news-article-draft"
);

const authorUserId = createUuid();

function draftInput(id: string, overrides: { title?: string } = {}) {
    return {
        id,
        title: overrides.title ?? "Нова новина",
        htmlContent: "<p>Текст на новината</p>",
        isPublic: true,
        thumbnailImageId: null,
        actorUserId: authorUserId,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    prepareCurrentUserOperationLogMock.mockResolvedValue(writeLogMock);
    dispatchManyMock.mockResolvedValue(undefined);
    updateMock.mockResolvedValue(undefined);
    cleanupMock.mockResolvedValue(undefined);
});

describe("completeNewsArticleDraftUseCase", () => {
    describe("success", () => {
        it("completes the draft with its content, dispatches its events, logs the change and cleans up documents", async () => {
            // Arrange
            const draft = NewsArticle.createDraft(authorUserId);
            findByIdMock.mockResolvedValue(draft);
            const request = draftInput(draft.id);

            // Act
            const result = await completeNewsArticleDraftUseCase(request);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ newsArticleId: draft.id });
            expect(draft.isDraft).toBe(false);
            expect(draft.title).toBe(request.title);
            expect(updateMock).toHaveBeenCalledWith(draft);
            expect(dispatchManyMock).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith({
                newsArticleId: draft.id,
            });
            expect(cleanupMock).toHaveBeenCalledWith({
                newsArticleId: draft.id,
                htmlContent: draft.htmlContent,
                thumbnailImageId: null,
            });
        });
    });

    describe("failure", () => {
        it("reports not found when the draft does not exist", async () => {
            // Arrange
            const id = createUuid();
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await completeNewsArticleDraftUseCase(
                draftInput(id),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(str.news.errors.notFound);
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the content validation failure without saving when the title is empty", async () => {
            // Arrange
            const draft = NewsArticle.createDraft(authorUserId);
            findByIdMock.mockResolvedValue(draft);

            // Act
            const result = await completeNewsArticleDraftUseCase(
                draftInput(draft.id, { title: "" }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(updateMock).not.toHaveBeenCalled();
            expect(dispatchManyMock).not.toHaveBeenCalled();
            expect(cleanupMock).not.toHaveBeenCalled();
        });
    });
});
