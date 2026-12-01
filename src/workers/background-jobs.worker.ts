import { createDomainEventHandlerRegistry } from "@/building-blocks/application/domain-events";
import { documentDomainEventHandlers } from "@/building-blocks/document";
import { startDomainEventWorker } from "@/building-blocks/infrastructure/domain-events";
import {
    environmentVariableNames,
    getOptionalEnvironmentValue,
} from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import { registerProcessErrorHandlers } from "@/building-blocks/infrastructure/process-error-handlers";
import { startWorkerHeartbeat } from "@/building-blocks/infrastructure/queues";
import { initializeTelemetry } from "@/building-blocks/infrastructure/telemetry";
import {
    startPublicationCheckWorker,
    startPublicationFormDocumentSweepWorker,
    startPublicationFormDocumentWorker,
} from "@/building-blocks/publication-forms-shared";
import {
    concessionsDomainEventHandlers,
    scheduleMissingConcessionExecutionInfoDocuments,
    scheduleMissingConcessionNoticeDocuments,
    startConcessionHardDeleteWorker,
} from "@/modules/concessions";
import {
    contentLibraryDomainEventHandlers,
    startPageDocumentCleanupWorker,
} from "@/modules/content-library";
import { coreDomainEventHandlers } from "@/modules/core";
import {
    newsDomainEventHandlers,
    startNewsArticleDocumentCleanupWorker,
} from "@/modules/news";
import {
    proceduresDomainEventHandlers,
    scheduleMissingNoticeDocuments,
    startProcedureCorrigendumNoticeDocumentWorker,
    startProcedureHardDeleteWorker,
} from "@/modules/procedures";
import { startProcedureBatchClosingReminderEmailWorker } from "./procedure-batch-closing-reminder/procedure-batch-closing-reminder-email-worker";
import { startProcedureBatchClosingReminderWorker } from "./procedure-batch-closing-reminder/procedure-batch-closing-reminder-worker";
import { startSubscriptionDigestEmailWorker } from "./subscription-digest/subscription-digest-email-worker";
import { startSubscriptionDigestWorker } from "./subscription-digest/subscription-digest-worker";

const workerName = "background-jobs";
// The longest delay setInterval accepts.
const idleKeepAliveIntervalMilliseconds = 2_147_483_647;

async function startBackgroundJobs(): Promise<void> {
    const registry = createDomainEventHandlerRegistry([
        ...documentDomainEventHandlers,
        ...coreDomainEventHandlers,
        ...contentLibraryDomainEventHandlers,
        ...newsDomainEventHandlers,
        ...proceduresDomainEventHandlers,
        ...concessionsDomainEventHandlers,
    ]);

    // Which modules grow publication forms is knowledge of the composition, not of
    // the shared sweep or of either module: one cron reads one shared work list, and
    // each module says which of its forms are missing a document and what to call
    // them.
    const noticeDocumentSweepSchedulers = [
        { name: "procedures", schedule: scheduleMissingNoticeDocuments },
        {
            name: "concessions",
            schedule: scheduleMissingConcessionNoticeDocuments,
        },
        {
            name: "concession-execution-info",
            schedule: scheduleMissingConcessionExecutionInfoDocuments,
        },
    ];

    logger.info("worker.started", { workerName });

    // One process hosts every background consumer on the shared pg-boss instance:
    // the domain-event pipeline and the cron-scheduled sweeps. Each start call
    // registers its subscriptions and resolves; the polling loops run concurrently.
    await Promise.all([
        startDomainEventWorker({ registry }),
        startPublicationCheckWorker(),
        startPublicationFormDocumentWorker(),
        startProcedureCorrigendumNoticeDocumentWorker(),
        startPublicationFormDocumentSweepWorker({
            schedulers: noticeDocumentSweepSchedulers,
        }),
        startPageDocumentCleanupWorker(),
        startConcessionHardDeleteWorker(),
        startProcedureHardDeleteWorker(),
        startNewsArticleDocumentCleanupWorker(),
        startSubscriptionDigestWorker(),
        startSubscriptionDigestEmailWorker(),
        startProcedureBatchClosingReminderWorker(),
        startProcedureBatchClosingReminderEmailWorker(),
        startWorkerHeartbeat(),
    ]);
}

registerProcessErrorHandlers();
await initializeTelemetry();

if (
    getOptionalEnvironmentValue(
        environmentVariableNames.backgroundJobsEnabled,
    ) === "true"
) {
    await startBackgroundJobs();
} else {
    logger.warn("worker.disabled", {
        workerName,
        variableName: environmentVariableNames.backgroundJobsEnabled,
    });
    // An idle process with nothing scheduled would exit, and a supervisor's
    // restart policy would then restart it in a loop; the timer keeps it alive.
    setInterval(() => undefined, idleKeepAliveIntervalMilliseconds);
}
