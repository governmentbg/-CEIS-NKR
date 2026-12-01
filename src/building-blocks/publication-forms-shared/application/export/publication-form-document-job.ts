import "server-only";

import { getQueueClient, queues } from "../../../infrastructure/queues";
import type { NoticeDocumentNaming } from "./notice-document-naming";

// The naming is resolved by the owning module, which is the only side that
// knows whether a form key is this notice or a corrigendum of it. It travels on
// the job because the worker producing the document is shared.
export interface PublicationFormDocumentJob extends NoticeDocumentNaming {
    readonly publicationFormId: string;
}

// Schedules the published notice document for a form that has just reached
// Published. Must be called inside the transaction that publishes it: the queue
// client joins the caller's transaction, so the job exists only if the
// publication itself commits.
export async function enqueuePublicationFormDocument(
    job: PublicationFormDocumentJob,
): Promise<void> {
    await getQueueClient().send(queues.publicationFormDocument, job);
}
