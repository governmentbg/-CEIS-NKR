import { beforeEach, describe, expect, it, vi } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";

const { startScheduledQueueWorkerMock, sweepPageDocumentsMock, logInfoMock } =
    vi.hoisted(() => ({
        startScheduledQueueWorkerMock: vi.fn(),
        sweepPageDocumentsMock: vi.fn(),
        logInfoMock: vi.fn(),
    }));

vi.mock("@/building-blocks/infrastructure/queues", () => ({
    queues: { pageDocumentCleanup: "page-document-cleanup" },
    startScheduledQueueWorker: startScheduledQueueWorkerMock,
}));
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { info: logInfoMock },
}));
vi.mock("../../application/sweep-page-documents", () => ({
    sweepPageDocuments: sweepPageDocumentsMock,
}));

const { startPageDocumentCleanupWorker } = await import(
    "../../workers/page-document-cleanup-worker"
);

const workerId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    startScheduledQueueWorkerMock.mockResolvedValue(workerId);
});

describe("startPageDocumentCleanupWorker", () => {
    describe("success", () => {
        it("starts the scheduled cleanup worker on its queue with the default cron when no input is given", async () => {
            // Arrange
            const expectedQueueName = "page-document-cleanup";

            // Act
            const id = await startPageDocumentCleanupWorker();

            // Assert
            expect(id).toBe(workerId);
            expect(startScheduledQueueWorkerMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    queueName: expectedQueueName,
                    defaultCronExpression: "0 3 * * *",
                    queueClient: undefined,
                    pollingIntervalSeconds: undefined,
                }),
            );
        });

        it("sweeps page documents on each tick and logs the summary", async () => {
            // Arrange
            const summary = { deletedDraftCount: 2, sweptLinkedPageCount: 5 };
            sweepPageDocumentsMock.mockResolvedValue(summary);
            await startPageDocumentCleanupWorker();
            const options = startScheduledQueueWorkerMock.mock.calls[0]?.[0];

            // Act
            await options.handleTick();

            // Assert
            expect(sweepPageDocumentsMock).toHaveBeenCalledTimes(1);
            expect(logInfoMock).toHaveBeenCalledWith(
                "public-content.page-document-cleanup.completed",
                summary,
            );
        });
    });
});
