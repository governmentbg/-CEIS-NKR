import "server-only";

import {
    getQueueClient,
    queues,
} from "@/building-blocks/infrastructure/queues";

export interface ProcedureCorrigendumNoticeDocumentJob {
    readonly procedurePublicationId: string;
}

// Joins the caller's transaction, so the job exists only if what scheduled it
// commits.
export async function enqueueProcedureCorrigendumNoticeDocument(
    job: ProcedureCorrigendumNoticeDocumentJob,
): Promise<void> {
    await getQueueClient().send(queues.procedureCorrigendumNoticeDocument, job);
}
