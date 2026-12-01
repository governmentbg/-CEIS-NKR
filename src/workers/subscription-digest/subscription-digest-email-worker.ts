import "server-only";

import { auditActorContext } from "@/building-blocks/infrastructure/database";
import { getEmailService } from "@/building-blocks/infrastructure/emails";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    getQueueClient,
    type QueueClient,
    type QueueJob,
    queues,
} from "@/building-blocks/infrastructure/queues";
import {
    applicationSpanNames,
    extractTraceContext,
    runWithSpan,
} from "@/building-blocks/infrastructure/telemetry";
import { createSubscriptionDigestEmail } from "./subscription-digest-email-builder";
import type { SubscriptionDigestEmailJob } from "./subscription-digest-email-job";

export type StartSubscriptionDigestEmailWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly batchSize?: number;
    readonly localConcurrency?: number;
    readonly pollingIntervalSeconds?: number;
};

// Sends the digest email for one matched subscriber, on its own retrying
// queue rather than inside the gather tick: sending reaches an external SMTP
// relay, and the gather tick's own queue expires after 900 seconds, which a
// slow or partly-failing relay could threaten if sends happened inline.
//
// Jobs are consumed with modest concurrency (not one at a time, unlike the
// publication-form document render): the goal is capping — not eliminating —
// concurrent connections against an unpooled relay.
export async function startSubscriptionDigestEmailWorker({
    queueClient = getQueueClient(),
    batchSize = 5,
    localConcurrency = 5,
    pollingIntervalSeconds = 5,
}: StartSubscriptionDigestEmailWorkerInput = {}): Promise<string> {
    await queueClient.start();
    await queueClient.ensureQueues();

    return queueClient.work<SubscriptionDigestEmailJob>(
        queues.subscriptionDigestEmail,
        { batchSize, localConcurrency, pollingIntervalSeconds },
        executeDigestEmailJob,
    );
}

function executeDigestEmailJob(
    job: QueueJob<SubscriptionDigestEmailJob>,
): Promise<void> {
    return extractTraceContext(job.traceContext, () =>
        runWithSpan(
            applicationSpanNames.subscriptionDigestEmailWorkerJobExecute,
            {
                "queue.name": queues.subscriptionDigestEmail,
                "job.name": job.name,
            },
            () =>
                auditActorContext.runWithUserId(job.currentUserId, () =>
                    sendDigestEmail(job),
                ),
        ),
    );
}

// A thrown send error is left to propagate so the job is marked failed and
// surfaces for an operator to inspect, rather than retried automatically
// (see the queue configuration for why).
async function sendDigestEmail(
    job: QueueJob<SubscriptionDigestEmailJob>,
): Promise<void> {
    const email = await createSubscriptionDigestEmail(job.data);
    await getEmailService().sendEmail(email);

    logger.info("subscriptions.digest.email-sent", {
        emailSubscriptionId: job.data.emailSubscriptionId,
    });
}
