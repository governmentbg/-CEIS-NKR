import "server-only";

import { environmentVariableNames } from "../../infrastructure/environment";
import { logger } from "../../infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "../../infrastructure/queues";
import { applicationSpanNames } from "../../infrastructure/telemetry";
import { publicationFormService } from "../application/publication-form-service";

// Default cadence for asking the external publisher whether submitted notices
// are published: once daily at 15:30 UTC. TED flips a notice to PUBLISHED by
// 09:00 CET on the publication date in production and at ~16:00 CET (mock) on
// the preview environment, so 15:30 UTC (16:30 CET / 17:30 CEST) catches both
// the same day. Override per environment with
// PUBLICATION_FORM_PUBLICATION_CHECK_CRON.
const defaultCronExpression = "30 15 * * *";

export type StartPublicationCheckWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Each tick sweeps every submission awaiting an external publication decision;
// the sweep is idempotent, so overlapping or missed ticks are harmless.
export function startPublicationCheckWorker({
    queueClient,
    pollingIntervalSeconds,
}: StartPublicationCheckWorkerInput = {}): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.publicationFormPublicationCheck,
        cronEnvironmentVariableName:
            environmentVariableNames.publicationFormPublicationCheckCron,
        defaultCronExpression,
        spanName: applicationSpanNames.publicationCheckWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        async handleTick(): Promise<void> {
            const summary =
                await publicationFormService.checkPendingPublications();

            logger.info("publication-forms.publication-check.completed", {
                ...summary,
            });
        },
    });
}
