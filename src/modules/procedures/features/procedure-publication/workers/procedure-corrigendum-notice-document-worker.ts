import "server-only";

import { auditActorContext } from "@/building-blocks/infrastructure/database";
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
import { storeProcedureCorrigendumNoticeDocument } from "../application/procedure-corrigendum-notice/procedure-corrigendum-notice-document";
import type { ProcedureCorrigendumNoticeDocumentJob } from "../application/procedure-corrigendum-notice/procedure-corrigendum-notice-document-job";

export type StartProcedureCorrigendumNoticeDocumentWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly batchSize?: number;
    readonly localConcurrency?: number;
    readonly pollingIntervalSeconds?: number;
};

export async function startProcedureCorrigendumNoticeDocumentWorker({
    queueClient = getQueueClient(),
    batchSize = 1,
    localConcurrency = 1,
    pollingIntervalSeconds = 5,
}: StartProcedureCorrigendumNoticeDocumentWorkerInput = {}): Promise<string> {
    await queueClient.start();
    await queueClient.ensureQueues();

    return queueClient.work<ProcedureCorrigendumNoticeDocumentJob>(
        queues.procedureCorrigendumNoticeDocument,
        { batchSize, localConcurrency, pollingIntervalSeconds },
        executeJob,
    );
}

function executeJob(
    job: QueueJob<ProcedureCorrigendumNoticeDocumentJob>,
): Promise<void> {
    return extractTraceContext(job.traceContext, () =>
        runWithSpan(
            applicationSpanNames.procedureCorrigendumNoticeDocumentWorkerJobExecute,
            {
                "queue.name": queues.procedureCorrigendumNoticeDocument,
                "job.name": job.name,
            },
            () =>
                auditActorContext.runWithUserId(job.currentUserId, () =>
                    generateDocument(job.data),
                ),
        ),
    );
}

// A failure Result is terminal and only logged; a thrown error is left to the
// queue's retries.
async function generateDocument({
    procedurePublicationId,
}: ProcedureCorrigendumNoticeDocumentJob): Promise<void> {
    const result = await storeProcedureCorrigendumNoticeDocument(
        procedurePublicationId,
    );

    if (!result.isSuccess) {
        logger.error(
            new Error("The corrigendum notice document could not be produced."),
            "procedures.corrigendum-notice.generation-rejected",
            {
                procedurePublicationId,
                messageKeyword: result.error.messageKeyword,
            },
        );

        return;
    }

    logger.info("procedures.corrigendum-notice.generated", {
        procedurePublicationId,
        documentId: result.value.documentId,
    });
}
