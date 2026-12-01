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
import { createProcedureBatchClosingReminderEmail } from "./procedure-batch-closing-reminder-email-builder";
import type { ProcedureBatchClosingReminderEmailJob } from "./procedure-batch-closing-reminder-email-job";

type StartProcedureBatchClosingReminderEmailWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Sends on its own queue rather than inside the sweep tick, as the
// subscription digest does, so a slow SMTP relay cannot run the tick past its
// expiry.
export async function startProcedureBatchClosingReminderEmailWorker({
    queueClient = getQueueClient(),
    pollingIntervalSeconds = 5,
}: StartProcedureBatchClosingReminderEmailWorkerInput = {}): Promise<string> {
    await queueClient.start();
    await queueClient.ensureQueues();

    return queueClient.work<ProcedureBatchClosingReminderEmailJob>(
        queues.procedureBatchClosingReminderEmail,
        { batchSize: 5, localConcurrency: 5, pollingIntervalSeconds },
        executeClosingReminderEmailJob,
    );
}

function executeClosingReminderEmailJob(
    job: QueueJob<ProcedureBatchClosingReminderEmailJob>,
): Promise<void> {
    return extractTraceContext(job.traceContext, () =>
        runWithSpan(
            applicationSpanNames.procedureBatchClosingReminderEmailWorkerJobExecute,
            {
                "queue.name": queues.procedureBatchClosingReminderEmail,
                "job.name": job.name,
            },
            () =>
                auditActorContext.runWithUserId(job.currentUserId, () =>
                    sendClosingReminderEmail(job),
                ),
        ),
    );
}

async function sendClosingReminderEmail(
    job: QueueJob<ProcedureBatchClosingReminderEmailJob>,
): Promise<void> {
    const email = await createProcedureBatchClosingReminderEmail(job.data);
    await getEmailService().sendEmail(email);

    logger.info("procedures.batch-closing-reminder.email-sent", {
        concedentOrganizationId: job.data.concedentOrganizationId,
        batchCount: job.data.batches.length,
    });
}
