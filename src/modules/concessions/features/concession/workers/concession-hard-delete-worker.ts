import "server-only";

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import { sweepDeletedConcessions } from "../application/sweep-deleted-concessions/sweep-deleted-concessions";

// Default cadence: once daily at 03:00 UTC, a low-traffic window matching
// every other cron sweep in this codebase. Override per environment with
// CONCESSION_HARD_DELETE_CRON.
const defaultCronExpression = "0 3 * * *";

export type StartConcessionHardDeleteWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Each tick permanently purges soft-deleted draft concessions past their
// retention window; the sweep is idempotent, so overlapping or missed ticks
// are harmless.
export function startConcessionHardDeleteWorker({
    queueClient,
    pollingIntervalSeconds,
}: StartConcessionHardDeleteWorkerInput = {}): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.concessionHardDelete,
        cronEnvironmentVariableName:
            environmentVariableNames.concessionHardDeleteCron,
        defaultCronExpression,
        spanName: applicationSpanNames.concessionHardDeleteWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        async handleTick(): Promise<void> {
            const summary = await sweepDeletedConcessions();

            logger.info("concessions.hard-delete.completed", { ...summary });
        },
    });
}
