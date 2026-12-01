import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getQueueClient, type QueueJob } from "../../queue-client";
import { queueConfigurations } from "../../queue-options";
import { queueSchema } from "../../queue-schema";
import { queues } from "../../queues";

const mocks = vi.hoisted(() => ({
    backend: {
        start: vi.fn(),
        stop: vi.fn(),
        send: vi.fn(),
        insert: vi.fn(),
        schedule: vi.fn(),
        work: vi.fn(),
        fail: vi.fn(),
        getQueue: vi.fn(),
        updateQueue: vi.fn(),
        createQueue: vi.fn(),
    },
    PgBoss: vi.fn(),
    fromPrisma: vi.fn(),
    getCurrentAuditActorUserIdOrDefault: vi.fn(),
    getCurrentTransaction: vi.fn(),
    injectTraceContext: vi.fn(),
    loggerError: vi.fn(),
}));

vi.mock("pg-boss", () => ({
    PgBoss: mocks.PgBoss,
    fromPrisma: mocks.fromPrisma,
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    auditActorContext: {
        getCurrentAuditActorUserIdOrDefault:
            mocks.getCurrentAuditActorUserIdOrDefault,
    },
    getCurrentTransaction: mocks.getCurrentTransaction,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: {
        error: mocks.loggerError,
    },
}));

vi.mock("@/building-blocks/infrastructure/telemetry", () => ({
    injectTraceContext: mocks.injectTraceContext,
}));

const connectionString = "postgresql://nkr:secret@localhost:5432/nkr_test";
const queueName = queues.domainEvents;
const cronExpression = "*/15 * * * *";
const workerId = "worker-1";
const auditUserId = "11111111-1111-7111-8111-111111111111";
const defaultAuditUserId = "00000000-0000-7000-8000-000000000000";
const traceCarrier = { traceparent: "00-trace-span-01" };
const transaction = { id: "transaction" };
const preparedDatabase = { prismaTransaction: transaction };
const originalDatabaseUrl = process.env.DATABASE_URL;

const globalForQueueClient = globalThis as unknown as {
    queueClient?: unknown;
    queueBackend?: unknown;
};

function useFreshQueueClient() {
    delete globalForQueueClient.queueClient;
    delete globalForQueueClient.queueBackend;

    return getQueueClient();
}

function captureWorkHandler(): (jobs: unknown[]) => Promise<void> {
    const [, , handler] = mocks.backend.work.mock.calls[0];

    return handler as (jobs: unknown[]) => Promise<void>;
}

function envelopeFor(payload: object, currentUserId = auditUserId) {
    return {
        __ncr_current_user_id: currentUserId,
        __ncr_queue_payload: payload,
        __ncr_trace_context: traceCarrier,
    };
}

beforeEach(() => {
    process.env.DATABASE_URL = connectionString;
    mocks.PgBoss.mockImplementation(function createBackend() {
        return mocks.backend;
    });
    mocks.fromPrisma.mockImplementation((tx: unknown) => ({
        prismaTransaction: tx,
    }));
    mocks.backend.start.mockResolvedValue(mocks.backend);
    mocks.backend.stop.mockResolvedValue(undefined);
    mocks.backend.send.mockResolvedValue("job-id");
    mocks.backend.insert.mockResolvedValue(undefined);
    mocks.backend.schedule.mockResolvedValue(undefined);
    mocks.backend.work.mockResolvedValue(workerId);
    mocks.backend.fail.mockResolvedValue(undefined);
    mocks.backend.getQueue.mockResolvedValue(null);
    mocks.backend.updateQueue.mockResolvedValue(undefined);
    mocks.backend.createQueue.mockResolvedValue(undefined);
    mocks.getCurrentAuditActorUserIdOrDefault.mockResolvedValue(auditUserId);
    mocks.getCurrentTransaction.mockReturnValue(transaction);
    mocks.injectTraceContext.mockReturnValue(traceCarrier);
});

afterEach(() => {
    delete globalForQueueClient.queueClient;
    delete globalForQueueClient.queueBackend;
    if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
    } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
    }
    vi.clearAllMocks();
});

describe("getQueueClient", () => {
    describe("success", () => {
        it("creates the queue backend once and reuses the same client", () => {
            // Arrange
            const firstClient = useFreshQueueClient();

            // Act
            const secondClient = getQueueClient();

            // Assert
            expect(secondClient).toBe(firstClient);
            expect(mocks.PgBoss).toHaveBeenCalledTimes(1);
            expect(mocks.PgBoss).toHaveBeenCalledWith({
                connectionString,
                migrate: false,
                schema: queueSchema,
            });
        });

        it("reuses an existing queue backend when only the client is missing", () => {
            // Arrange
            useFreshQueueClient();
            delete globalForQueueClient.queueClient;

            // Act
            getQueueClient();

            // Assert
            expect(mocks.PgBoss).toHaveBeenCalledTimes(1);
        });
    });

    describe("failure", () => {
        it("refuses to create the queue backend without a database connection string", () => {
            // Arrange
            delete process.env.DATABASE_URL;
            delete globalForQueueClient.queueClient;
            delete globalForQueueClient.queueBackend;

            // Act
            const act = () => getQueueClient();

            // Assert
            expect(act).toThrow(
                "DATABASE_URL must be configured before using queues.",
            );
            expect(mocks.PgBoss).not.toHaveBeenCalled();
        });
    });
});

describe("queue client", () => {
    describe("success", () => {
        it("starts the backend once across repeated starts", async () => {
            // Arrange
            const client = useFreshQueueClient();

            // Act
            await client.start();
            await client.start();

            // Assert
            expect(mocks.backend.start).toHaveBeenCalledTimes(1);
        });

        it("stops the backend and starts it again on the next use", async () => {
            // Arrange
            const client = useFreshQueueClient();
            await client.start();

            // Act
            await client.stop();
            await client.start();

            // Assert
            expect(mocks.backend.stop).toHaveBeenCalledTimes(1);
            expect(mocks.backend.start).toHaveBeenCalledTimes(2);
        });

        it("creates the queues that do not exist and updates those that do", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const existingQueueName = queues.domainEvents;
            mocks.backend.getQueue.mockImplementation(async (name: string) =>
                name === existingQueueName ? { name } : null,
            );

            // Act
            await client.ensureQueues();

            // Assert
            expect(mocks.backend.updateQueue).toHaveBeenCalledWith(
                existingQueueName,
                queueConfigurations[existingQueueName],
            );
            expect(mocks.backend.createQueue).toHaveBeenCalledWith(
                queues.publicationFormDocument,
                queueConfigurations[queues.publicationFormDocument],
            );
            expect(mocks.backend.createQueue).not.toHaveBeenCalledWith(
                existingQueueName,
                expect.anything(),
            );
        });

        it("configures the queues only once", async () => {
            // Arrange
            const client = useFreshQueueClient();

            // Act
            await client.ensureQueues();
            await client.ensureQueues();

            // Assert
            expect(mocks.backend.getQueue).toHaveBeenCalledTimes(
                Object.keys(queueConfigurations).length,
            );
        });

        it("sends a job inside the current transaction with the enqueuing user and trace context", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const payload = { procedureId: "42" };

            // Act
            const result = await client.send(queueName, payload);

            // Assert
            expect(mocks.backend.send).toHaveBeenCalledWith(
                queueName,
                envelopeFor(payload),
                { db: preparedDatabase },
            );
            expect(result).toBe("job-id");
        });

        it("does nothing when sending an empty batch", async () => {
            // Arrange
            const client = useFreshQueueClient();

            // Act
            await client.sendMany(queueName, []);

            // Assert
            expect(mocks.backend.insert).not.toHaveBeenCalled();
            expect(mocks.backend.getQueue).not.toHaveBeenCalled();
        });

        it("inserts a batch of jobs in one statement inside the current transaction", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const firstPayload = { procedureId: "1" };
            const secondPayload = { procedureId: "2" };

            // Act
            await client.sendMany(queueName, [firstPayload, secondPayload]);

            // Assert
            expect(mocks.backend.insert).toHaveBeenCalledWith(
                queueName,
                [
                    { data: envelopeFor(firstPayload) },
                    { data: envelopeFor(secondPayload) },
                ],
                { db: preparedDatabase },
            );
        });

        it("registers the cron schedule of a queue with one catch-up job for ticks missed while stopped", async () => {
            // Arrange
            const client = useFreshQueueClient();

            // Act
            await client.schedule(queueName, cronExpression);

            // Assert
            expect(mocks.backend.schedule).toHaveBeenCalledWith(
                queueName,
                cronExpression,
                null,
                { missed: "once" },
            );
        });

        it("delivers each job of a batch with its payload and the user who enqueued it", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const handler = vi.fn().mockResolvedValue(undefined);
            const payload = { procedureId: "42" };

            // Act
            const result = await client.work(queueName, {}, handler);
            await captureWorkHandler()([
                {
                    data: envelopeFor(
                        payload,
                        "22222222-2222-7222-8222-222222222222",
                    ),
                    id: "job-1",
                    name: "publish",
                },
            ]);

            // Assert
            expect(result).toBe(workerId);
            expect(handler).toHaveBeenCalledWith({
                currentUserId: "22222222-2222-7222-8222-222222222222",
                data: payload,
                id: "job-1",
                name: "publish",
                traceContext: traceCarrier,
            } satisfies QueueJob);
        });

        it("delivers a scheduled job without a payload using the default audit actor", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const handler = vi.fn().mockResolvedValue(undefined);
            mocks.getCurrentAuditActorUserIdOrDefault.mockResolvedValue(
                defaultAuditUserId,
            );
            await client.work(queueName, {}, handler);

            // Act
            await captureWorkHandler()([
                { data: null, id: "job-2", name: "tick" },
                { data: {}, id: "job-3", name: "tick" },
            ]);

            // Assert
            expect(handler).toHaveBeenCalledTimes(2);
            expect(handler).toHaveBeenNthCalledWith(1, {
                currentUserId: defaultAuditUserId,
                data: {},
                id: "job-2",
                name: "tick",
                traceContext: undefined,
            });
            expect(handler).toHaveBeenNthCalledWith(2, {
                currentUserId: defaultAuditUserId,
                data: {},
                id: "job-3",
                name: "tick",
                traceContext: undefined,
            });
        });

        it("fails a throwing job on its own and still delivers its batch siblings", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const jobError = new Error("Publication failed");
            const handler = vi
                .fn()
                .mockRejectedValueOnce(jobError)
                .mockResolvedValueOnce(undefined);
            await client.work(queueName, {}, handler);

            // Act
            await captureWorkHandler()([
                {
                    data: envelopeFor({ procedureId: "1" }),
                    id: "job-1",
                    name: "publish",
                },
                {
                    data: envelopeFor({ procedureId: "2" }),
                    id: "job-2",
                    name: "publish",
                },
            ]);

            // Assert
            expect(mocks.backend.fail).toHaveBeenCalledWith(
                queueName,
                "job-1",
                jobError,
            );
            expect(handler).toHaveBeenCalledTimes(2);
            expect(mocks.backend.fail).toHaveBeenCalledTimes(1);
        });

        it("wraps a non-error failure before failing the job", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const handler = vi.fn().mockRejectedValue("unexpected");
            await client.work(queueName, {}, handler);

            // Act
            await captureWorkHandler()([
                {
                    data: envelopeFor({ procedureId: "1" }),
                    id: "job-1",
                    name: "publish",
                },
            ]);

            // Assert
            expect(mocks.backend.fail).toHaveBeenCalledWith(
                queueName,
                "job-1",
                new Error("unexpected"),
            );
        });

        it("logs a failed acknowledgement and continues with the batch", async () => {
            // Arrange
            const client = useFreshQueueClient();
            const jobError = new Error("Publication failed");
            const ackError = new Error("Connection lost");
            const handler = vi
                .fn()
                .mockRejectedValueOnce(jobError)
                .mockResolvedValueOnce(undefined);
            mocks.backend.fail.mockRejectedValueOnce(ackError);
            await client.work(queueName, {}, handler);

            // Act
            await captureWorkHandler()([
                {
                    data: envelopeFor({ procedureId: "1" }),
                    id: "job-1",
                    name: "publish",
                },
                {
                    data: envelopeFor({ procedureId: "2" }),
                    id: "job-2",
                    name: "publish",
                },
            ]);

            // Assert
            expect(mocks.loggerError).toHaveBeenCalledWith(
                ackError,
                "queue.job.fail-ack-failed",
                { jobId: "job-1", queueName },
            );
            expect(handler).toHaveBeenCalledTimes(2);
        });
    });

    describe("failure", () => {
        it("refuses to send a job outside a transaction", async () => {
            // Arrange
            const client = useFreshQueueClient();
            mocks.getCurrentTransaction.mockReturnValue(undefined);

            // Act
            const act = client.send(queueName, { procedureId: "42" });

            // Assert
            await expect(act).rejects.toThrow(
                "Queue jobs must be dispatched inside a transaction.",
            );
            expect(mocks.backend.send).not.toHaveBeenCalled();
        });

        it("refuses to send a batch outside a transaction", async () => {
            // Arrange
            const client = useFreshQueueClient();
            mocks.getCurrentTransaction.mockReturnValue(undefined);

            // Act
            const act = client.sendMany(queueName, [{ procedureId: "42" }]);

            // Assert
            await expect(act).rejects.toThrow(
                "Queue jobs must be dispatched inside a transaction.",
            );
            expect(mocks.backend.insert).not.toHaveBeenCalled();
        });
    });
});
