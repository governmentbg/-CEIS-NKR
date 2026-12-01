import "server-only";

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import { runSubscriptionDigest } from "./run-subscription-digest";

// 04:00 UTC = 07:00 Sofia (EEST, summer) / 06:00 Sofia (EET, winter), a
// low-traffic window before the workday. Override per environment with
// SUBSCRIPTION_DIGEST_CRON.
const defaultCronExpression = "0 4 * * *";

export type StartSubscriptionDigestWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Each tick re-derives its own window from the last successful run's
// watermark, so an overlapping or missed tick is harmless: the next run
// simply covers whatever window is still outstanding.
export function startSubscriptionDigestWorker({
    queueClient,
    pollingIntervalSeconds,
}: StartSubscriptionDigestWorkerInput = {}): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.subscriptionDigest,
        cronEnvironmentVariableName:
            environmentVariableNames.subscriptionDigestCron,
        defaultCronExpression,
        spanName: applicationSpanNames.subscriptionDigestWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        async handleTick(): Promise<void> {
            const summary = await runSubscriptionDigest();

            logger.info("subscriptions.digest.completed", { ...summary });
        },
    });
}
