import "server-only";

import { auditActorContext } from "../../infrastructure/database";
import { logger } from "../../infrastructure/logging";
import {
    getQueueClient,
    type QueueClient,
    type QueueJob,
    queues,
} from "../../infrastructure/queues";
import {
    applicationSpanNames,
    extractTraceContext,
    runWithSpan,
} from "../../infrastructure/telemetry";
import type { PublicationFormDocumentJob } from "../application/export/publication-form-document-job";
import { storePublishedNoticeDocument } from "../application/export/store-published-notice-document";

export type StartPublicationFormDocumentWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly batchSize?: number;
    readonly localConcurrency?: number;
    readonly pollingIntervalSeconds?: number;
};

// Produces the published notice document off the publication transition, on its
// own retrying queue rather than in the domain-event handler: rendering reaches
// an external service and the domain-events queue neither retries nor tolerates
// a long-running handler, which holds a database transaction open.
//
// Jobs are consumed one at a time because a render is an external request the
// publisher prefers unparallelised.
export async function startPublicationFormDocumentWorker({
    queueClient = getQueueClient(),
    batchSize = 1,
    localConcurrency = 1,
    pollingIntervalSeconds = 5,
}: StartPublicationFormDocumentWorkerInput = {}): Promise<string> {
    await queueClient.start();
    await queueClient.ensureQueues();

    return queueClient.work<PublicationFormDocumentJob>(
        queues.publicationFormDocument,
        { batchSize, localConcurrency, pollingIntervalSeconds },
        executeDocumentJob,
    );
}

function executeDocumentJob(
    job: QueueJob<PublicationFormDocumentJob>,
): Promise<void> {
    return extractTraceContext(job.traceContext, () =>
        runWithSpan(
            applicationSpanNames.publicationFormDocumentWorkerJobExecute,
            {
                "queue.name": queues.publicationFormDocument,
                "job.name": job.name,
            },
            () =>
                auditActorContext.runWithUserId(job.currentUserId, () =>
                    generateDocument(job),
                ),
        ),
    );
}

// A failure Result is terminal — no retry can change it — so it is logged and
// the job completes. Anything thrown is left to propagate: that is the external
// render failing, which is what the queue's retries exist for.
async function generateDocument(
    job: QueueJob<PublicationFormDocumentJob>,
): Promise<void> {
    const {
        publicationFormId,
        titleKeyword,
        titleValues,
        fileNameKeyword,
        fileNameValues,
    } = job.data;
    const result = await storePublishedNoticeDocument({
        publicationFormId,
        titleKeyword,
        titleValues,
        fileNameKeyword,
        fileNameValues,
    });

    if (!result.isSuccess) {
        logger.error(
            new Error("The published notice document could not be produced."),
            "publication-forms.document.generation-rejected",
            {
                publicationFormId,
                messageKeyword: result.error.messageKeyword,
            },
        );

        return;
    }

    logger.info("publication-forms.document.generated", {
        publicationFormId,
        documentId: result.value.documentId,
    });
}
