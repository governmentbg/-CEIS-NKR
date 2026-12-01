import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    executeInTransaction: vi.fn(),
    runWithUserId: vi.fn(),
    loggerError: vi.fn(),
    getQueueClient: vi.fn(),
    extractTraceContext: vi.fn(),
    runWithSpan: vi.fn(),
    start: vi.fn(),
    markCompleted: vi.fn(),
}));

vi.mock("../../../database", () => ({
    executeInTransaction: mocks.executeInTransaction,
    auditActorContext: { runWithUserId: mocks.runWithUserId },
}));
vi.mock("../../../logging", () => ({
    logger: { error: mocks.loggerError },
}));
vi.mock("../../../queues", () => ({
    getQueueClient: mocks.getQueueClient,
    queues: { domainEvents: "domain-events" },
}));
vi.mock("../../../telemetry", () => ({
    applicationSpanNames: {
        domainEventWorkerJobExecute: "worker.domain-events.job.execute",
    },
    extractTraceContext: mocks.extractTraceContext,
    runWithSpan: mocks.runWithSpan,
}));
vi.mock("../../domain-event-handler-execution-repository", () => ({
    domainEventHandlerExecutionRepository: {
        start: mocks.start,
        markCompleted: mocks.markCompleted,
    },
}));

import type { DomainEventHandler } from "../../../../application/domain-events";
import { createDomainEventHandlerRegistry } from "../../../../application/domain-events";
import type { DomainEvent } from "../../../../domain/events";
import type { QueueClient, QueueJob } from "../../../queues";
import { startDomainEventWorker } from "../../domain-event-worker";

type QueueClientDouble = {
    start: ReturnType<typeof vi.fn>;
    ensureQueues: ReturnType<typeof vi.fn>;
    work: ReturnType<typeof vi.fn>;
};

type JobHandler = (job: QueueJob<DomainEvent>) => Promise<void>;

const eventType = "procedure.published";
const queueName = "domain-events";
const jobId = "job-1";
const jobName = "domain-event";
const currentUserId = "11111111-1111-7111-8111-111111111111";
const transactionOptions = { timeout: 60_000 };
const event: DomainEvent = {
    type: eventType,
    payload: { procedureId: "procedure-1" },
};
const traceContext = { traceparent: "00-trace-span-01" };

function createHandler(name: string, handle = vi.fn()): DomainEventHandler {
    return { eventType, name, handle };
}

function createJob(
    overrides: Partial<QueueJob<DomainEvent>> = {},
): QueueJob<DomainEvent> {
    return {
        id: jobId,
        name: jobName,
        data: event,
        currentUserId,
        ...overrides,
    };
}

function createQueueClient(): QueueClientDouble {
    return {
        start: vi.fn().mockResolvedValue(undefined),
        ensureQueues: vi.fn().mockResolvedValue(undefined),
        work: vi.fn().mockResolvedValue("worker-id"),
    };
}

async function startWorkerWith(
    handlers: readonly DomainEventHandler[],
    queueClient: QueueClientDouble,
): Promise<JobHandler> {
    await startDomainEventWorker({
        registry: createDomainEventHandlerRegistry(handlers),
        queueClient: queueClient as unknown as QueueClient,
    });

    return queueClient.work.mock.calls[0]?.[2] as JobHandler;
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.executeInTransaction.mockImplementation(
        (operation: () => Promise<unknown>) => operation(),
    );
    mocks.runWithUserId.mockImplementation(
        (_userId: string, operation: () => Promise<unknown>) => operation(),
    );
    mocks.extractTraceContext.mockImplementation(
        (_carrier: unknown, operation: () => unknown) => operation(),
    );
    mocks.runWithSpan.mockImplementation(
        (_name: string, _attributes: unknown, operation: () => unknown) =>
            operation(),
    );
    mocks.start.mockResolvedValue("started");
    mocks.markCompleted.mockResolvedValue(undefined);
});

describe("startDomainEventWorker", () => {
    describe("success", () => {
        it("starts the queue client, ensures the queues and subscribes with the given worker options", async () => {
            // Arrange
            const queueClient = createQueueClient();
            const options = {
                batchSize: 3,
                localConcurrency: 2,
                pollingIntervalSeconds: 7,
            };

            // Act
            const workerId = await startDomainEventWorker({
                registry: createDomainEventHandlerRegistry([]),
                queueClient: queueClient as unknown as QueueClient,
                ...options,
            });

            // Assert
            expect(queueClient.start).toHaveBeenCalledTimes(1);
            expect(queueClient.ensureQueues).toHaveBeenCalledTimes(1);
            expect(queueClient.work).toHaveBeenCalledWith(
                queueName,
                options,
                expect.any(Function),
            );
            expect(workerId).toBe("worker-id");
        });

        it("subscribes with the default worker options and the shared queue client when none are given", async () => {
            // Arrange
            const queueClient = createQueueClient();
            mocks.getQueueClient.mockReturnValue(queueClient);

            // Act
            await startDomainEventWorker({
                registry: createDomainEventHandlerRegistry([]),
            });

            // Assert
            expect(queueClient.work).toHaveBeenCalledWith(
                queueName,
                {
                    batchSize: 5,
                    localConcurrency: 1,
                    pollingIntervalSeconds: 2,
                },
                expect.any(Function),
            );
        });
    });
});

describe("domain event job execution", () => {
    describe("success", () => {
        it("runs every handler of the event type in its own transaction and records its completion", async () => {
            // Arrange
            const firstHandler = createHandler("first");
            const secondHandler = createHandler("second");
            const runJob = await startWorkerWith(
                [firstHandler, secondHandler],
                createQueueClient(),
            );
            const job = createJob();

            // Act
            await runJob(job);

            // Assert
            expect(mocks.executeInTransaction).toHaveBeenCalledTimes(2);
            expect(mocks.executeInTransaction).toHaveBeenCalledWith(
                expect.any(Function),
                transactionOptions,
            );
            expect(mocks.start.mock.calls).toEqual([
                [{ queueJobId: jobId, handlerName: "first" }],
                [{ queueJobId: jobId, handlerName: "second" }],
            ]);
            expect(firstHandler.handle).toHaveBeenCalledWith(event);
            expect(secondHandler.handle).toHaveBeenCalledWith(event);
            expect(mocks.markCompleted.mock.calls).toEqual([
                [{ queueJobId: jobId, eventType, handlerName: "first" }],
                [{ queueJobId: jobId, eventType, handlerName: "second" }],
            ]);
        });

        it("skips a handler whose execution was already recorded for the job", async () => {
            // Arrange
            const handler = createHandler("notify");
            mocks.start.mockResolvedValue("already-completed");
            const runJob = await startWorkerWith(
                [handler],
                createQueueClient(),
            );

            // Act
            await runJob(createJob());

            // Assert
            expect(handler.handle).not.toHaveBeenCalled();
            expect(mocks.markCompleted).not.toHaveBeenCalled();
        });

        it("runs the job under the user who enqueued it and within the job's trace context", async () => {
            // Arrange
            const runJob = await startWorkerWith([], createQueueClient());
            const job = createJob({ traceContext });

            // Act
            await runJob(job);

            // Assert
            expect(mocks.extractTraceContext).toHaveBeenCalledWith(
                traceContext,
                expect.any(Function),
            );
            expect(mocks.runWithUserId).toHaveBeenCalledWith(
                currentUserId,
                expect.any(Function),
            );
        });
    });

    describe("failure", () => {
        it("logs the job failure and rethrows it when the job cannot be processed", async () => {
            // Arrange
            const failure = new Error("registry unavailable");
            const runJob = await startWorkerWith([], createQueueClient());
            mocks.runWithUserId.mockRejectedValue(failure);

            // Act
            const run = runJob(createJob());

            // Assert
            await expect(run).rejects.toBe(failure);
            expect(mocks.loggerError).toHaveBeenCalledWith(
                failure,
                "worker.job.failed",
                { queueName, jobName },
            );
        });

        it("keeps running the remaining handlers and rethrows the collected handler failures", async () => {
            // Arrange
            const failure = new Error("notice submission timed out");
            const failingHandler = createHandler(
                "failing",
                vi.fn().mockRejectedValue(failure),
            );
            const healthyHandler = createHandler("healthy");
            const runJob = await startWorkerWith(
                [failingHandler, healthyHandler],
                createQueueClient(),
            );

            // Act
            const run = runJob(createJob());

            // Assert
            await expect(run).rejects.toThrow(AggregateError);
            await expect(run).rejects.toThrow(
                `1 of 2 domain-event handlers failed for ${eventType}`,
            );
            expect(healthyHandler.handle).toHaveBeenCalledWith(event);
            expect(mocks.markCompleted).toHaveBeenCalledTimes(1);
            expect(mocks.markCompleted).toHaveBeenCalledWith({
                queueJobId: jobId,
                eventType,
                handlerName: "healthy",
            });
            expect(mocks.loggerError).toHaveBeenCalledWith(
                failure,
                "domain-event.handler.failed",
                {
                    queueName,
                    jobName,
                    eventType,
                    handlerName: "failing",
                },
            );
        });
    });
});
