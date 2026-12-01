import "server-only";

import { getClosingReminderDueCutoff } from "../../domain/procedure-batch";
import type { ProcedureBatchClosingReminderRow } from "../../infrastructure/models/procedure-read-models";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";

export function findProcedureBatchesDueForClosingReminder(
    now: Date,
): Promise<readonly ProcedureBatchClosingReminderRow[]> {
    return procedureBatchReadOnlyRepository.findDueForClosingReminder(
        getClosingReminderDueCutoff(now),
    );
}
