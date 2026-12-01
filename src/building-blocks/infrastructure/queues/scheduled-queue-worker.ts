import "server-only";

import { auditActorContext } from "../database";
import {
    type EnvironmentVariableName,
    getOptionalEnvironmentValue,
} from "../environment";
import { logger } from "../logging";
import {
    type ApplicationSpanName,
    extractTraceContext,
    runWithSpan,
} from "../telemetry";
import { getQueueClient, type QueueClient } from "./queue-client";
import type { QueueName } from "./queues";

export type StartScheduledQueueWorkerInput = {
    readonly queueName: QueueName;
    // Overrides the default cadence per environment when set.
    readonly cronEnvironmentVariableName: EnvironmentVariableName;
    readonly defaultCronExpression: string;
    // Each scheduled job traces its ticks under its own span name, declared in
    // applicationSpanNames.
    readonly spanName: ApplicationSpanName;
    // Runs one scheduled tick. The tick owns its domain logging; transport
    // concerns (tracing, audit actor, error reporting) are handled here.
    readonly handleTick: () => Promise<void>;
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Generic host for a cron-driven queue: registers (upserts) the queue's
// schedule and consumes its ticks one at a time. pg-boss creates a payloadless
// job per due tick, so a tick means nothing more than "run the handler now";
// handlers must therefore be idempotent sweeps that read their own work list.
export async function startScheduledQueueWorker({
    queueName,
    cronEnvironmentVariableName,
    defaultCronExpression,
    spanName,
    handleTick,
    queueClient = getQueueClient(),
    pollingIntervalSeconds = 30,
}: StartScheduledQueueWorkerInput): Promise<string> {
    const cronExpression =
        getOptionalEnvironmentValue(cronEnvironmentVariableName) ??
        defaultCronExpression;

    await queueClient.start();
    await queueClient.ensureQueues();
    await queueClient.schedule(queueName, cronExpression);

    logger.info("worker.schedule.registered", {
        queueName,
        cronExpression,
    });

    return queueClient.work(
        queueName,
        {
            batchSize: 1,
            localConcurrency: 1,
            pollingIntervalSeconds,
        },
        (job) =>
            extractTraceContext(job.traceContext, () =>
                runWithSpan(
                    spanName,
                    {
                        "queue.name": queueName,
                        "job.name": job.name,
                    },
                    async () => {
                        try {
                            await auditActorContext.runWithUserId(
                                job.currentUserId,
                                handleTick,
                            );
                        } catch (error) {
                            logger.error(error, "worker.job.failed", {
                                queueName,
                                jobName: job.name,
                            });
                            throw error;
                        }
                    },
                ),
            ),
    );
}
