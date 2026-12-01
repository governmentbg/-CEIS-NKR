import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { environmentVariableNames } from "../../../environment";
import type { QueueClient, QueueJob } from "../../queue-client";
import { queues } from "../../queues";
import type { StartScheduledQueueWorkerInput } from "../../scheduled-queue-worker";
import { startScheduledQueueWorker } from "../../scheduled-queue-worker";

const mocks = vi.hoisted(() => ({
    getQueueClient: vi.fn(),
    getOptionalEnvironmentValue: vi.fn(),
    loggerInfo: vi.fn(),
    loggerError: vi.fn(),
    runWithUserId: vi.fn(),
}));

vi.mock("../../queue-client", () => ({
    getQueueClient: mocks.getQueueClient,
}));

vi.mock("../../../environment", async (importOriginal) => ({
    ...(await importOriginal()),
    getOptionalEnvironmentValue: mocks.getOptionalEnvironmentValue,
}));

vi.mock("../../../logging", () => ({
    logger: {
        error: mocks.loggerError,
        info: mocks.loggerInfo,
    },
}));

vi.mock("../../../database", () => ({
    auditActorContext: {
        runWithUserId: mocks.runWithUserId,
    },
}));

vi.mock("../../../telemetry", () => ({
    extractTraceContext: (_carrier: unknown, run: () => unknown) => run(),
    runWithSpan: (
        _spanName: string,
        _attributes: unknown,
        run: () => unknown,
    ) => run(),
}));

const queueName = queues.procedureBatchClosingReminder;
const spanName = "worker.procedure-batch-closing-reminder.job.execute";
const cronEnvironmentVariableName =
    environmentVariableNames.procedureBatchClosingReminderCron;
const defaultCronExpression = "*/15 * * * *";
const configuredCronExpression = "0 6 * * *";
const workerId = "worker-1";
const currentUserId = "11111111-1111-7111-8111-111111111111";

const queueClientMock = {
    start: vi.fn(),
    ensureQueues: vi.fn(),
    schedule: vi.fn(),
    work: vi.fn(),
};

function createJob(name: string): QueueJob {
    return {
        currentUserId,
        data: {},
        id: "job-1",
        name,
    };
}

function captureWorkHandler(): (job: QueueJob) => Promise<void> {
    const [, , handler] = queueClientMock.work.mock.calls[0];

    return handler as (job: QueueJob) => Promise<void>;
}

function startWorker(overrides: Partial<StartScheduledQueueWorkerInput> = {}) {
    return startScheduledQueueWorker({
        cronEnvironmentVariableName,
        defaultCronExpression,
        handleTick: vi.fn().mockResolvedValue(undefined),
        queueName,
        spanName,
        ...overrides,
    });
}

beforeEach(() => {
    queueClientMock.start.mockResolvedValue(undefined);
    queueClientMock.ensureQueues.mockResolvedValue(undefined);
    queueClientMock.schedule.mockResolvedValue(undefined);
    queueClientMock.work.mockResolvedValue(workerId);
    mocks.getQueueClient.mockReturnValue(queueClientMock);
    mocks.getOptionalEnvironmentValue.mockReturnValue(undefined);
    mocks.runWithUserId.mockImplementation(
        (_userId: string, run: () => Promise<void>) => run(),
    );
});

afterEach(() => {
    vi.clearAllMocks();
});

describe("startScheduledQueueWorker", () => {
    describe("success", () => {
        it("registers the default schedule and consumes the queue one tick at a time", async () => {
            // Arrange
            const queueClient = queueClientMock as unknown as QueueClient;

            // Act
            const result = await startWorker({ queueClient });

            // Assert
            expect(queueClientMock.start).toHaveBeenCalledTimes(1);
            expect(queueClientMock.ensureQueues).toHaveBeenCalledTimes(1);
            expect(queueClientMock.schedule).toHaveBeenCalledWith(
                queueName,
                defaultCronExpression,
            );
            expect(mocks.loggerInfo).toHaveBeenCalledWith(
                "worker.schedule.registered",
                {
                    queueName,
                    cronExpression: defaultCronExpression,
                },
            );
            expect(queueClientMock.work).toHaveBeenCalledWith(
                queueName,
                {
                    batchSize: 1,
                    localConcurrency: 1,
                    pollingIntervalSeconds: 30,
                },
                expect.any(Function),
            );
            expect(result).toBe(workerId);
        });

        it("uses the cron expression configured in the environment over the default", async () => {
            // Arrange
            mocks.getOptionalEnvironmentValue.mockReturnValue(
                configuredCronExpression,
            );
            const queueClient = queueClientMock as unknown as QueueClient;

            // Act
            await startWorker({ queueClient });

            // Assert
            expect(mocks.getOptionalEnvironmentValue).toHaveBeenCalledWith(
                cronEnvironmentVariableName,
            );
            expect(queueClientMock.schedule).toHaveBeenCalledWith(
                queueName,
                configuredCronExpression,
            );
        });

        it("polls at the requested interval", async () => {
            // Arrange
            const pollingIntervalSeconds = 5;
            const queueClient = queueClientMock as unknown as QueueClient;

            // Act
            await startWorker({ pollingIntervalSeconds, queueClient });

            // Assert
            expect(queueClientMock.work).toHaveBeenCalledWith(
                queueName,
                expect.objectContaining({ pollingIntervalSeconds }),
                expect.any(Function),
            );
        });

        it("uses the default queue client when none is provided", async () => {
            // Act
            await startWorker();

            // Assert
            expect(mocks.getQueueClient).toHaveBeenCalledTimes(1);
            expect(queueClientMock.schedule).toHaveBeenCalledWith(
                queueName,
                defaultCronExpression,
            );
        });

        it("runs the tick as the job's current user", async () => {
            // Arrange
            const handleTick = vi.fn().mockResolvedValue(undefined);
            const queueClient = queueClientMock as unknown as QueueClient;
            await startWorker({ handleTick, queueClient });
            const handler = captureWorkHandler();

            // Act
            await handler(createJob("tick"));

            // Assert
            expect(mocks.runWithUserId).toHaveBeenCalledWith(
                currentUserId,
                handleTick,
            );
            expect(handleTick).toHaveBeenCalledTimes(1);
            expect(mocks.loggerError).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("logs and rethrows a failed tick so the job is not acknowledged", async () => {
            // Arrange
            const tickError = new Error("Deadline sweep failed");
            const handleTick = vi.fn().mockRejectedValue(tickError);
            const queueClient = queueClientMock as unknown as QueueClient;
            await startWorker({ handleTick, queueClient });
            const handler = captureWorkHandler();
            const job = createJob("tick");

            // Act
            const act = handler(job);

            // Assert
            await expect(act).rejects.toBe(tickError);
            expect(mocks.loggerError).toHaveBeenCalledWith(
                tickError,
                "worker.job.failed",
                {
                    jobName: job.name,
                    queueName,
                },
            );
        });
    });
});
