import {
    executeInTransaction,
    getDatabaseClient,
    prisma,
} from "@/building-blocks/infrastructure/database";

// The publication-number counters are registry-wide rows, but integration files
// run in parallel against one database, so a spec asserting how far a counter
// moved would also count the values other workers allocate meanwhile. Every
// allocation takes this advisory lock shared (see mocks.ts) in the transaction
// that allocates; a spec measuring a counter holds it exclusively, which holds
// the other workers' allocations off until it finishes. The holder's own
// allocations skip the lock, since they would otherwise wait on it. Keep the
// measured window short: a held-off allocation still runs against its
// transaction's timeout.
const sequenceCounterLockKey = 740_133_101;

let holdsSequenceCountersExclusively = false;

// A transaction-scoped lock taken outside a transaction is released as soon as
// its statement ends, so an allocation without an ambient transaction (a domain
// event handler a test calls directly, outside the worker) gets one here.
export function allocateOnSequenceCounterTurn(
    allocate: () => Promise<number>,
): Promise<number> {
    return executeInTransaction(async () => {
        if (!holdsSequenceCountersExclusively) {
            await getDatabaseClient()
                .$executeRaw`SELECT pg_advisory_xact_lock_shared(${sequenceCounterLockKey}::bigint)`;
        }

        return allocate();
    });
}

export function withExclusiveSequenceCounters(
    measure: () => Promise<void>,
): Promise<void> {
    return prisma.$transaction(
        async (transaction) => {
            await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${sequenceCounterLockKey}::bigint)`;
            holdsSequenceCountersExclusively = true;
            try {
                await measure();
            } finally {
                holdsSequenceCountersExclusively = false;
            }
        },
        { maxWait: 5_000, timeout: 60_000 },
    );
}
