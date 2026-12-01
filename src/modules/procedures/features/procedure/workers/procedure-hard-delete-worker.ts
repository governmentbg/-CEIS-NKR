import "server-only";

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import { sweepDeletedProcedures } from "../application/sweep-deleted-procedures/sweep-deleted-procedures";

// Default cadence: once daily at 03:00 UTC, a low-traffic window matching
// every other cron sweep in this codebase. Override per environment with
// PROCEDURE_HARD_DELETE_CRON.
const defaultCronExpression = "0 3 * * *";

export type StartProcedureHardDeleteWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Each tick permanently purges soft-deleted draft procedures past their
// retention window; the sweep is idempotent, so overlapping or missed ticks
// are harmless.
export function startProcedureHardDeleteWorker({
    queueClient,
    pollingIntervalSeconds,
}: StartProcedureHardDeleteWorkerInput = {}): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.procedureHardDelete,
        cronEnvironmentVariableName:
            environmentVariableNames.procedureHardDeleteCron,
        defaultCronExpression,
        spanName: applicationSpanNames.procedureHardDeleteWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        async handleTick(): Promise<void> {
            const summary = await sweepDeletedProcedures();

            logger.info("procedures.hard-delete.completed", { ...summary });
        },
    });
}
