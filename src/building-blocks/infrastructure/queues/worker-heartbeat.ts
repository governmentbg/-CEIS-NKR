import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { getDatabaseClient } from "../database";
import { getQueueClient, type QueueClient } from "./queue-client";
import { queueSchema } from "./queue-schema";
import { queues } from "./queues";

const heartbeatCronExpression = "* * * * *";

export async function startWorkerHeartbeat(
    queueClient: QueueClient = getQueueClient(),
): Promise<string> {
    await queueClient.start();
    await queueClient.ensureQueues();
    await queueClient.schedule(queues.workerHeartbeat, heartbeatCronExpression);

    return queueClient.work(
        queues.workerHeartbeat,
        { batchSize: 1, localConcurrency: 1, pollingIntervalSeconds: 30 },
        async () => undefined,
    );
}

// Every pg-boss instance, the web application's included, enqueues the cron
// ticks, so only a completed tick proves that a worker is consuming jobs.
export async function getLatestWorkerHeartbeat(): Promise<Date | null> {
    const [row] = await getDatabaseClient().$queryRaw<
        { completedOn: Date | null }[]
    >(Prisma.sql`
        SELECT max(completed_on) AS "completedOn"
        FROM ${Prisma.raw(queueSchema)}.job
        WHERE name = ${queues.workerHeartbeat} AND state = 'completed'
    `);

    return row?.completedOn ?? null;
}
