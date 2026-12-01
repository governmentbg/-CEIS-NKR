import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { queues } from "@/building-blocks/infrastructure/queues";

const {
    startScheduledQueueWorkerMock,
    sweepNewsArticleDocumentsMock,
    loggerInfoMock,
} = vi.hoisted(() => ({
    startScheduledQueueWorkerMock: vi.fn(),
    sweepNewsArticleDocumentsMock: vi.fn(),
    loggerInfoMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { info: loggerInfoMock },
}));

vi.mock("@/building-blocks/infrastructure/queues", async (original) => ({
    ...(await original<
        typeof import("@/building-blocks/infrastructure/queues")
    >()),
    startScheduledQueueWorker: startScheduledQueueWorkerMock,
}));

vi.mock("../../application/sweep-news-article-documents", () => ({
    sweepNewsArticleDocuments: sweepNewsArticleDocumentsMock,
}));

const { startNewsArticleDocumentCleanupWorker } = await import(
    "../../workers/news-article-document-cleanup-worker"
);

const workerId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    startScheduledQueueWorkerMock.mockResolvedValue(workerId);
});

describe("startNewsArticleDocumentCleanupWorker", () => {
    describe("success", () => {
        it("starts a scheduled worker on the cleanup queue with the default daily cron and the given queue client and polling interval", async () => {
            // Arrange
            const queueClient = { name: "test-queue-client" };
            const pollingIntervalSeconds = 30;

            // Act
            const started = await startNewsArticleDocumentCleanupWorker({
                queueClient: queueClient as never,
                pollingIntervalSeconds,
            });

            // Assert
            expect(started).toBe(workerId);
            expect(startScheduledQueueWorkerMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    queueName: queues.newsArticleDocumentCleanup,
                    defaultCronExpression: "15 3 * * *",
                    queueClient,
                    pollingIntervalSeconds,
                }),
            );
        });

        it("sweeps the news article documents on each tick and logs the summary", async () => {
            // Arrange
            const summary = {
                deletedDraftCount: 2,
                sweptPublishedArticleCount: 5,
            };
            sweepNewsArticleDocumentsMock.mockResolvedValue(summary);
            await startNewsArticleDocumentCleanupWorker();
            const workerOptions =
                startScheduledQueueWorkerMock.mock.calls[0]?.[0];

            // Act
            await workerOptions.handleTick();

            // Assert
            expect(sweepNewsArticleDocumentsMock).toHaveBeenCalledTimes(1);
            expect(loggerInfoMock).toHaveBeenCalledWith(
                "news.article-document-cleanup.completed",
                summary,
            );
        });
    });
});
