import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    getConcedentProcedureManagers,
    getSystemGlobalAdministratorEmails,
} from "@/modules/core";
import {
    findProcedureBatchesDueForClosingReminder,
    recordProcedureBatchClosingRemindersSent,
} from "@/modules/procedures";
import { enqueueProcedureBatchClosingReminderEmails } from "./procedure-batch-closing-reminder-email-job";
import {
    type ConcedentClosingReminder,
    groupClosingRemindersByConcedent,
} from "./procedure-batch-closing-reminder-recipients";

interface ProcedureBatchClosingReminderSummary {
    readonly remindedBatches: number;
    readonly queuedEmails: number;
    readonly unreachableConcedents: number;
    readonly failedConcedents: number;
}

export async function runProcedureBatchClosingReminder(
    now: Date = new Date(),
): Promise<ProcedureBatchClosingReminderSummary> {
    const [batches, systemAdministratorEmails] = await Promise.all([
        findProcedureBatchesDueForClosingReminder(now),
        getSystemGlobalAdministratorEmails(),
    ]);

    if (batches.length === 0) {
        return {
            remindedBatches: 0,
            queuedEmails: 0,
            unreachableConcedents: 0,
            failedConcedents: 0,
        };
    }

    const concedentProcedureManagers = await getConcedentProcedureManagers([
        ...new Set(batches.map((batch) => batch.concedentOrganizationId)),
    ]);
    const reminders = groupClosingRemindersByConcedent({
        batches,
        concedentProcedureManagers,
        systemAdministratorEmails,
    });

    const summary = {
        remindedBatches: 0,
        queuedEmails: 0,
        unreachableConcedents: 0,
        failedConcedents: 0,
    };

    for (const reminder of reminders) {
        if (reminder.emails.length === 0) {
            logger.warn("procedures.batch-closing-reminder.no-recipient", {
                concedentOrganizationId: reminder.concedentOrganizationId,
            });
            summary.unreachableConcedents += 1;
            continue;
        }

        // The sweep runs weekly and is not retried, so one concedent's failure
        // must not hold back the reminders of the ones after it.
        try {
            const recordedBatchCount = await remindConcedent(reminder, now);
            summary.remindedBatches += recordedBatchCount;
            summary.queuedEmails +=
                recordedBatchCount > 0 ? reminder.emails.length : 0;
        } catch (error) {
            logger.error(
                error,
                "procedures.batch-closing-reminder.concedent-failed",
                { concedentOrganizationId: reminder.concedentOrganizationId },
            );
            summary.failedConcedents += 1;
        }
    }

    return summary;
}

// One transaction per concedent keeps each one as small as that concedent's
// files, however large the backlog. enqueueProcedureBatchClosingReminderEmails
// documents why the stamp and the queued e-mail share it.
function remindConcedent(
    reminder: ConcedentClosingReminder,
    now: Date,
): Promise<number> {
    return executeInTransaction(async () => {
        const recordedBatchIds = new Set(
            await recordProcedureBatchClosingRemindersSent(
                reminder.batches.map((batch) => batch.id),
                now,
            ),
        );
        const recordedBatches = reminder.batches.filter((batch) =>
            recordedBatchIds.has(batch.id),
        );

        if (recordedBatches.length > 0) {
            await enqueueProcedureBatchClosingReminderEmails(
                reminder.emails.map((recipients) => ({
                    concedentOrganizationId: reminder.concedentOrganizationId,
                    concedentName: reminder.concedentName,
                    to: recipients.to,
                    bcc: recipients.bcc,
                    batches: recordedBatches,
                })),
            );
        }

        return recordedBatches.length;
    });
}
