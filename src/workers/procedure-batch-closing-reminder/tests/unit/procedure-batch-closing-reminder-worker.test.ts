import { beforeEach, describe, expect, it, vi } from "vitest";
import type { QueueClient } from "@/building-blocks/infrastructure/queues";
import { queues } from "@/building-blocks/infrastructure/queues";
import { startProcedureBatchClosingReminderWorker } from "../../procedure-batch-closing-reminder-worker";
import { runProcedureBatchClosingReminder } from "../../run-procedure-batch-closing-reminder";

const mocks = vi.hoisted(() => ({
    loggerInfo: vi.fn(),
    startScheduledQueueWorker: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal()),
    startScheduledQueueWorker: mocks.startScheduledQueueWorker,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: {
        info: mocks.loggerInfo,
    },
}));

vi.mock("../../run-procedure-batch-closing-reminder", () => ({
    runProcedureBatchClosingReminder: vi.fn(),
}));

const workerId = "worker-reminder-1";
const summary = {
    remindedBatches: 3,
    queuedEmails: 2,
    unreachableConcedents: 1,
    failedConcedents: 0,
};

beforeEach(() => {
    vi.clearAllMocks();
    mocks.startScheduledQueueWorker.mockResolvedValue(workerId);
    vi.mocked(runProcedureBatchClosingReminder).mockResolvedValue(summary);
});

describe("startProcedureBatchClosingReminderWorker", () => {
    describe("success", () => {
        it("registers the weekly reminder schedule on its queue with the default cron expression", async () => {
            // Arrange
            const defaultCronExpression = "0 0 * * 1";

            // Act
            const result = await startProcedureBatchClosingReminderWorker();

            // Assert
            expect(mocks.startScheduledQueueWorker).toHaveBeenCalledWith(
                expect.objectContaining({
                    queueName: queues.procedureBatchClosingReminder,
                    defaultCronExpression,
                    queueClient: undefined,
                    pollingIntervalSeconds: undefined,
                }),
            );
            expect(result).toBe(workerId);
        });

        it("forwards the queue client and polling interval it is given", async () => {
            // Arrange
            const queueClient = {} as QueueClient;
            const pollingIntervalSeconds = 45;

            // Act
            await startProcedureBatchClosingReminderWorker({
                pollingIntervalSeconds,
                queueClient,
            });

            // Assert
            expect(mocks.startScheduledQueueWorker).toHaveBeenCalledWith(
                expect.objectContaining({
                    pollingIntervalSeconds,
                    queueClient,
                }),
            );
        });

        it("logs the summary of each sweep it runs", async () => {
            // Arrange
            await startProcedureBatchClosingReminderWorker();
            const input = mocks.startScheduledQueueWorker.mock.calls[0][0];

            // Act
            await input.handleTick();

            // Assert
            expect(runProcedureBatchClosingReminder).toHaveBeenCalledTimes(1);
            expect(mocks.loggerInfo).toHaveBeenCalledWith(
                "procedures.batch-closing-reminder.completed",
                summary,
            );
        });
    });
});
