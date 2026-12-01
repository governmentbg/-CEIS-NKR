import "server-only";

import { fromPrisma, type JobInsert, PgBoss } from "pg-boss";

import { auditActorContext, getCurrentTransaction } from "../database";
import { logger } from "../logging";
import { injectTraceContext, type TraceContextCarrier } from "../telemetry";
import { queueConfigurations } from "./queue-options";
import { queueSchema } from "./queue-schema";
import type { QueueName } from "./queues";

export const queuePayloadEnvelopeKey = "__ncr_queue_payload";
const queueTraceContextEnvelopeKey = "__ncr_trace_context";
export const queueCurrentUserIdEnvelopeKey = "__ncr_current_user_id";

export type QueueJob<TPayload extends object = object> = {
    readonly id: string;
    readonly name: string;
    readonly data: TPayload;
    readonly currentUserId: string;
    readonly traceContext?: TraceContextCarrier;
};

export type QueueWorkerOptions = {
    readonly batchSize?: number;
    readonly localConcurrency?: number;
    readonly pollingIntervalSeconds?: number;
};

export type QueueClient = {
    start(): Promise<void>;
    stop(): Promise<void>;
    ensureQueues(): Promise<void>;
    send<TPayload extends object>(
        queueName: QueueName,
        data: TPayload,
    ): Promise<string | null>;
    // Inserts every job in one statement instead of one round trip per job,
    // so enqueuing a large batch inside a single transaction doesn't scale
    // its duration — and its risk of hitting the transaction timeout — with
    // the number of jobs.
    sendMany<TPayload extends object>(
        queueName: QueueName,
        dataList: readonly TPayload[],
    ): Promise<void>;
    schedule(queueName: QueueName, cronExpression: string): Promise<void>;
    // Registers a consumer for the queue. The handler runs once per job and
    // each job is acknowledged on its own, so a handler that throws fails only
    // that job and never its batch siblings (see the implementation for why the
    // isolation has to live here).
    work<TPayload extends object>(
        queueName: QueueName,
        options: QueueWorkerOptions,
        handler: (job: QueueJob<TPayload>) => Promise<void>,
    ): Promise<string>;
};

const globalForQueueClient = globalThis as unknown as {
    queueClient?: QueueClient;
    queueBackend?: PgBoss;
};

export function getQueueClient(): QueueClient {
    if (!globalForQueueClient.queueBackend) {
        globalForQueueClient.queueBackend = createQueueBackend();
    }

    if (!globalForQueueClient.queueClient) {
        globalForQueueClient.queueClient = createQueueClient(
            globalForQueueClient.queueBackend,
        );
    }

    return globalForQueueClient.queueClient;
}

function createQueueBackend(): PgBoss {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
        throw new Error("DATABASE_URL must be configured before using queues.");
    }

    return new PgBoss({
        connectionString,
        migrate: false,
        schema: queueSchema,
    });
}

function createQueueClient(backend: PgBoss): QueueClient {
    let startPromise: Promise<PgBoss> | undefined;
    let ensureQueuesPromise: Promise<void> | undefined;

    async function startBackend(): Promise<void> {
        startPromise ??= backend.start();
        await startPromise;
    }

    async function ensureConfiguredQueues(): Promise<void> {
        await startBackend();

        ensureQueuesPromise ??= configureQueues(backend);
        await ensureQueuesPromise;
    }

    return {
        async start(): Promise<void> {
            await startBackend();
        },

        async stop(): Promise<void> {
            await backend.stop();
            startPromise = undefined;
            ensureQueuesPromise = undefined;
        },

        async ensureQueues(): Promise<void> {
            await ensureConfiguredQueues();
        },

        async send<TPayload extends object>(
            queueName: QueueName,
            data: TPayload,
        ): Promise<string | null> {
            await ensureConfiguredQueues();

            const transaction = getCurrentTransaction();

            if (!transaction) {
                throw new Error(
                    "Queue jobs must be dispatched inside a transaction.",
                );
            }

            return backend.send(
                queueName,
                await createQueuePayloadEnvelope(data),
                {
                    db: fromPrisma(transaction),
                },
            );
        },

        async sendMany<TPayload extends object>(
            queueName: QueueName,
            dataList: readonly TPayload[],
        ): Promise<void> {
            if (dataList.length === 0) {
                return;
            }

            await ensureConfiguredQueues();

            const transaction = getCurrentTransaction();

            if (!transaction) {
                throw new Error(
                    "Queue jobs must be dispatched inside a transaction.",
                );
            }

            const jobs: JobInsert[] = await Promise.all(
                dataList.map(async (data) => ({
                    data: await createQueuePayloadEnvelope(data),
                })),
            );

            await backend.insert(queueName, jobs, {
                db: fromPrisma(transaction),
            });
        },

        // Upserts the queue's cron schedule; pg-boss's scheduling monitor then
        // enqueues a job on every due tick. Jobs created this way carry no
        // payload envelope, so workers fall back to the default audit actor.
        // pg-boss skips ticks that came due while no instance was running, so
        // a restart just after a daily tick would postpone the sweep by a day;
        // `missed: once` enqueues one catch-up job for the latest such tick.
        async schedule(
            queueName: QueueName,
            cronExpression: string,
        ): Promise<void> {
            await ensureConfiguredQueues();

            await backend.schedule(queueName, cronExpression, null, {
                missed: "once",
            });
        },

        async work<TPayload extends object>(
            queueName: QueueName,
            options: QueueWorkerOptions,
            handler: (job: QueueJob<TPayload>) => Promise<void>,
        ): Promise<string> {
            await ensureConfiguredQueues();

            // pg-boss completes or fails an entire fetched batch on the single
            // outcome of this callback, so letting it throw would sink every
            // sibling job. Each job is processed and acknowledged on its own
            // instead: a failing job is failed individually — which moves it out
            // of the active state — and the jobs left active are completed by
            // pg-boss when this callback resolves. One poisoned job can no
            // longer take its batch down with it.
            return backend.work(
                queueName,
                options,
                async (jobs: PgBossQueueJob[]) => {
                    for (const backendJob of jobs) {
                        try {
                            await handler(
                                await createQueueJobFromBackendJob<TPayload>(
                                    backendJob,
                                ),
                            );
                        } catch (error) {
                            await failJobInIsolation(
                                backend,
                                queueName,
                                backendJob.id,
                                error,
                            );
                        }
                    }
                },
            );
        },
    };
}

// Fails a single job without disturbing its batch siblings. pg-boss serializes
// the payload onto the job's output, so the error surfaces exactly as a
// batch-level failure used to. A failure of the ack itself must not propagate
// either — that would abort the remaining jobs in the batch — so it is logged
// and the job is left for pg-boss to expire and reclaim.
async function failJobInIsolation(
    backend: PgBoss,
    queueName: QueueName,
    jobId: string,
    error: unknown,
): Promise<void> {
    try {
        await backend.fail(
            queueName,
            jobId,
            error instanceof Error ? error : new Error(String(error)),
        );
    } catch (failError) {
        logger.error(failError, "queue.job.fail-ack-failed", {
            queueName,
            jobId,
        });
    }
}

type QueuePayloadEnvelope<TPayload extends object> = {
    readonly [queueCurrentUserIdEnvelopeKey]: string;
    readonly [queuePayloadEnvelopeKey]: TPayload;
    readonly [queueTraceContextEnvelopeKey]?: TraceContextCarrier;
};

type PgBossQueueJob = {
    readonly id: string;
    readonly name: string;
    // Cron-scheduled jobs are created by pg-boss itself without a payload.
    readonly data: object | null;
};

async function createQueuePayloadEnvelope<TPayload extends object>(
    payload: TPayload,
): Promise<QueuePayloadEnvelope<TPayload>> {
    return {
        [queueCurrentUserIdEnvelopeKey]:
            await auditActorContext.getCurrentAuditActorUserIdOrDefault(),
        [queuePayloadEnvelopeKey]: payload,
        [queueTraceContextEnvelopeKey]: injectTraceContext(),
    };
}

async function createQueueJobFromBackendJob<TPayload extends object>(
    job: PgBossQueueJob,
): Promise<QueueJob<TPayload>> {
    const envelope = parseQueuePayloadEnvelope<TPayload>(job.data);

    return {
        id: job.id,
        name: job.name,
        currentUserId:
            envelope?.currentUserId ??
            (await auditActorContext.getCurrentAuditActorUserIdOrDefault()),
        data: envelope?.payload ?? ((job.data ?? {}) as TPayload),
        traceContext: envelope?.traceContext,
    };
}

function parseQueuePayloadEnvelope<TPayload extends object>(
    value: object | null,
):
    | {
          readonly payload: TPayload;
          readonly currentUserId?: string;
          readonly traceContext?: TraceContextCarrier;
      }
    | undefined {
    if (value === null || !(queuePayloadEnvelopeKey in value)) {
        return undefined;
    }

    const envelope = value as QueuePayloadEnvelope<TPayload>;

    return {
        currentUserId: envelope[queueCurrentUserIdEnvelopeKey],
        payload: envelope[queuePayloadEnvelopeKey],
        traceContext: envelope[queueTraceContextEnvelopeKey],
    };
}

async function configureQueues(backend: PgBoss): Promise<void> {
    for (const [queueName, queueConfiguration] of Object.entries(
        queueConfigurations,
    )) {
        const existingQueue = await backend.getQueue(queueName);

        if (existingQueue) {
            await backend.updateQueue(queueName, queueConfiguration);
            continue;
        }

        await backend.createQueue(queueName, queueConfiguration);
    }
}
