import "server-only";

import { environmentVariableNames } from "../../infrastructure/environment";
import { logger } from "../../infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "../../infrastructure/queues";
import { applicationSpanNames } from "../../infrastructure/telemetry";

// Default cadence: daily at 16:30 UTC, an hour behind the publication check that
// flips TED notices to published — so a form published by that sweep has had its
// own document job run and, if it failed, exhausted its retries before this
// backstop looks at it. Override per environment with
// PUBLICATION_FORM_DOCUMENT_SWEEP_CRON.
const defaultCronExpression = "30 16 * * *";

export interface PublicationFormDocumentSweepSummary {
    readonly examinedCandidates: number;
    readonly scheduled: number;
}

// One module's answer to "which published notices of mine still have no
// document". The sweep is one cron for every module because the work list it
// reads is one shared table; which forms a module owns and what its notices are
// called stay with the module, which is the only side that knows either.
export interface PublicationFormDocumentSweepScheduler {
    // Names the owning module, and is the prefix of the log key its tick emits.
    readonly name: string;
    readonly schedule: () => Promise<PublicationFormDocumentSweepSummary>;
}

export type StartPublicationFormDocumentSweepWorkerInput = {
    readonly schedulers: readonly PublicationFormDocumentSweepScheduler[];
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Each tick schedules the missing published notice documents; the sweep is
// idempotent — a form that acquires its document between the query and the job
// is a no-op — so overlapping or missed ticks are harmless.
export function startPublicationFormDocumentSweepWorker({
    schedulers,
    queueClient,
    pollingIntervalSeconds,
}: StartPublicationFormDocumentSweepWorkerInput): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.publicationFormDocumentSweep,
        cronEnvironmentVariableName:
            environmentVariableNames.publicationFormDocumentSweepCron,
        defaultCronExpression,
        spanName:
            applicationSpanNames.publicationFormDocumentSweepWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        handleTick: () => sweep(schedulers),
    });
}

// Schedulers run one after another rather than concurrently: they page the same
// shared work list, and each render they schedule costs an external call, so
// walking it twice at once buys nothing and doubles the load the tick lands on
// the render queue. A scheduler that throws does not stop the rest, and the
// failures are rethrown together so the tick is still marked failed.
async function sweep(
    schedulers: readonly PublicationFormDocumentSweepScheduler[],
): Promise<void> {
    const failures: unknown[] = [];

    for (const scheduler of schedulers) {
        try {
            const summary = await scheduler.schedule();

            logger.info(`${scheduler.name}.notice-document-sweep.completed`, {
                ...summary,
            });
        } catch (error) {
            logger.error(error, "publication-forms.document-sweep.failed", {
                schedulerName: scheduler.name,
            });
            failures.push(error);
        }
    }

    if (failures.length > 0) {
        throw new AggregateError(
            failures,
            `${failures.length} of ${schedulers.length} notice document sweeps failed.`,
        );
    }
}
