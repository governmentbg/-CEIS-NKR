import "server-only";

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import { runProcedureBatchClosingReminder } from "./run-procedure-batch-closing-reminder";

// Mondays 00:00 UTC = 02:00 Sofia (EET, winter) / 03:00 Sofia (EEST, summer).
// Override per environment with PROCEDURE_BATCH_CLOSING_REMINDER_CRON.
const defaultCronExpression = "0 0 * * 1";

type StartProcedureBatchClosingReminderWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

export function startProcedureBatchClosingReminderWorker({
    queueClient,
    pollingIntervalSeconds,
}: StartProcedureBatchClosingReminderWorkerInput = {}): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.procedureBatchClosingReminder,
        cronEnvironmentVariableName:
            environmentVariableNames.procedureBatchClosingReminderCron,
        defaultCronExpression,
        spanName:
            applicationSpanNames.procedureBatchClosingReminderWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        async handleTick(): Promise<void> {
            const summary = await runProcedureBatchClosingReminder();

            logger.info("procedures.batch-closing-reminder.completed", {
                ...summary,
            });
        },
    });
}
