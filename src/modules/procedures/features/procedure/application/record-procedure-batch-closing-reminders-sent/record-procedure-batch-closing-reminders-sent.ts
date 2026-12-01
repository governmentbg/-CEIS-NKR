import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";

// Returns the files actually stamped. A file closed, or already reminded, since
// it was found due is skipped under its row lock, so the caller sends e-mail
// only for what this returns. Joins the caller's transaction when there is one,
// which is how the stamp and the queued e-mail commit together.
export function recordProcedureBatchClosingRemindersSent(
    batchIds: readonly string[],
    sentAt: Date,
): Promise<readonly string[]> {
    return executeInTransaction(async () => {
        const recordedBatchIds: string[] = [];

        for (const batchId of batchIds) {
            const batch =
                await procedureBatchRepository.findByIdForUpdate(batchId);
            if (!batch) {
                logger.warn("procedures.batch-closing-reminder.batch-skipped", {
                    batchId,
                });
                continue;
            }

            const procedureStatuses =
                await procedureBatchReadOnlyRepository.findProcedureStatuses(
                    batch.id,
                );

            const recordResult = batch.recordClosingReminderSent({
                sentAt,
                procedureStatuses,
            });
            if (!recordResult.isSuccess) {
                logger.warn("procedures.batch-closing-reminder.batch-skipped", {
                    batchId,
                    messageKeyword: recordResult.error.messageKeyword,
                });
                continue;
            }

            await procedureBatchRepository.update(batch);
            recordedBatchIds.push(batch.id);
        }

        return recordedBatchIds;
    });
}
