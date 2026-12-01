import { setTimeout as delay } from "node:timers/promises";

import {
    executeInTransaction,
    prisma,
} from "@/building-blocks/infrastructure/database";

const lockWaitPollIntervalMs = 20;
const lockWaitTimeoutMs = 5_000;

export interface HeldTransaction {
    commit(): Promise<void>;
}

// Runs the work in a unit-of-work transaction and keeps it open until commit(),
// so a spec can start a competing operation while the work's row locks and
// uncommitted rows are still held. Use cases the work calls join this
// transaction instead of committing their own.
export async function openHeldTransaction(
    work: () => Promise<unknown>,
): Promise<HeldTransaction> {
    const { promise: released, resolve: release } =
        Promise.withResolvers<void>();
    const { promise: workDone, resolve: markWorkDone } =
        Promise.withResolvers<void>();

    const transaction = executeInTransaction(async () => {
        await work();
        markWorkDone();
        await released;
    });

    await Promise.race([workDone, transaction]);

    return {
        async commit() {
            release();
            await transaction;
        },
    };
}

// Resolves true once some session of the test database waits on a lock, or
// false when none does within the timeout.
export async function waitForLockWaiter(): Promise<boolean> {
    const deadline = Date.now() + lockWaitTimeoutMs;

    while (Date.now() < deadline) {
        const [{ waiting }] = await prisma.$queryRaw<{ waiting: boolean }[]>`
            SELECT EXISTS (
                SELECT 1 FROM pg_stat_activity
                WHERE datname = current_database()
                  AND wait_event_type = 'Lock'
            ) AS waiting
        `;
        if (waiting) {
            return true;
        }

        await delay(lockWaitPollIntervalMs);
    }

    return false;
}
