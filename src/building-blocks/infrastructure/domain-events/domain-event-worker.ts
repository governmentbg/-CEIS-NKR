import "server-only";

import {
    type DomainEventHandlerRegistry,
    startHandlerExecutionResult,
} from "../../application/domain-events";
import type { DomainEvent } from "../../domain/events";
import { auditActorContext, executeInTransaction } from "../database";
import { logger } from "../logging";
import {
    getQueueClient,
    type QueueClient,
    type QueueJob,
    queues,
} from "../queues";
import {
    applicationSpanNames,
    extractTraceContext,
    runWithSpan,
} from "../telemetry";

import { domainEventHandlerExecutionRepository } from "./domain-event-handler-execution-repository";

// Each handler runs inside one worker-opened database transaction, and a
// handler may await an external call (e.g. the TED notice submission, whose
// client allows 30s per request) — so the transaction gets more headroom than
// the application default.
const handlerTransactionOptions = { timeout: 60_000 };

export type StartDomainEventWorkerInput = {
    readonly registry: DomainEventHandlerRegistry;
    readonly queueClient?: QueueClient;
    readonly batchSize?: number;
    readonly localConcurrency?: number;
    readonly pollingIntervalSeconds?: number;
};

export async function startDomainEventWorker({
    registry,
    queueClient = getQueueClient(),
    batchSize = 5,
    localConcurrency = 1,
    pollingIntervalSeconds = 2,
}: StartDomainEventWorkerInput): Promise<string> {
    await queueClient.start();
    await queueClient.ensureQueues();

    return queueClient.work<DomainEvent>(
        queues.domainEvents,
        {
            batchSize,
            localConcurrency,
            pollingIntervalSeconds,
        },
        (job) => executeDomainEventJob(job, registry),
    );
}

function executeDomainEventJob(
    job: QueueJob<DomainEvent>,
    registry: DomainEventHandlerRegistry,
): Promise<void> {
    return extractTraceContext(job.traceContext, () =>
        runWithSpan(
            applicationSpanNames.domainEventWorkerJobExecute,
            {
                "queue.name": queues.domainEvents,
                "job.name": job.name,
            },
            async () => {
                try {
                    await auditActorContext.runWithUserId(
                        job.currentUserId,
                        () => handleDomainEventJob(job, registry),
                    );
                } catch (error) {
                    logger.error(error, "worker.job.failed", {
                        queueName: queues.domainEvents,
                        jobName: job.name,
                    });
                    throw error;
                }
            },
        ),
    );
}

async function handleDomainEventJob(
    job: QueueJob<DomainEvent>,
    registry: DomainEventHandlerRegistry,
): Promise<void> {
    const handlers = registry.getHandlers(job.data.type);
    const handlerFailures: unknown[] = [];

    // Each handler is an independent reaction, committed in its own transaction
    // and recorded per (job, handler): one handler failing must not stop the
    // rest from running. Failures are collected and rethrown together so the job
    // is still marked failed, and a later redelivery skips the handlers that
    // already completed and re-runs only the ones that did not.
    for (const handler of handlers) {
        try {
            await executeInTransaction(async () => {
                const startResult =
                    await domainEventHandlerExecutionRepository.start({
                        queueJobId: job.id,
                        handlerName: handler.name,
                    });

                if (
                    startResult === startHandlerExecutionResult.alreadyCompleted
                ) {
                    return;
                }

                await handler.handle(job.data);

                await domainEventHandlerExecutionRepository.markCompleted({
                    queueJobId: job.id,
                    eventType: job.data.type,
                    handlerName: handler.name,
                });
            }, handlerTransactionOptions);
        } catch (error) {
            logger.error(error, "domain-event.handler.failed", {
                queueName: queues.domainEvents,
                jobName: job.name,
                eventType: job.data.type,
                handlerName: handler.name,
            });
            handlerFailures.push(error);
        }
    }

    if (handlerFailures.length > 0) {
        throw new AggregateError(
            handlerFailures,
            `${handlerFailures.length} of ${handlers.length} domain-event handlers failed for ${job.data.type}`,
        );
    }
}
