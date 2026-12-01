import "server-only";

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import { sweepPageDocuments } from "../application/sweep-page-documents";

// Default cadence: once daily at 03:00 UTC, a low-traffic window. Override
// per environment with PAGE_DOCUMENT_CLEANUP_CRON.
const defaultCronExpression = "0 3 * * *";

export type StartPageDocumentCleanupWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Each tick sweeps abandoned Page drafts and re-checks every linked Page's
// documents against its current content; the sweep is idempotent, so
// overlapping or missed ticks are harmless.
export function startPageDocumentCleanupWorker({
    queueClient,
    pollingIntervalSeconds,
}: StartPageDocumentCleanupWorkerInput = {}): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.pageDocumentCleanup,
        cronEnvironmentVariableName:
            environmentVariableNames.pageDocumentCleanupCron,
        defaultCronExpression,
        spanName: applicationSpanNames.pageDocumentCleanupWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        async handleTick(): Promise<void> {
            const summary = await sweepPageDocuments();

            logger.info("public-content.page-document-cleanup.completed", {
                ...summary,
            });
        },
    });
}
