import "server-only";

import {
    getQueueClient,
    queues,
} from "@/building-blocks/infrastructure/queues";
import type { ProcedureBatchClosingReminderRow } from "@/modules/procedures";

export interface ProcedureBatchClosingReminderEmailJob {
    readonly concedentOrganizationId: string;
    readonly concedentName: string;
    readonly to: readonly string[];
    readonly bcc: readonly string[];
    readonly batches: readonly ProcedureBatchClosingReminderRow[];
}

// Must be called inside the transaction that stamps the files as reminded: the
// queue client joins the caller's transaction, so a crash in between can
// neither send without stamping nor stamp without sending.
export async function enqueueProcedureBatchClosingReminderEmails(
    jobs: readonly ProcedureBatchClosingReminderEmailJob[],
): Promise<void> {
    await getQueueClient().sendMany(
        queues.procedureBatchClosingReminderEmail,
        jobs,
    );
}
