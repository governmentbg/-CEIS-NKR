import { prisma } from "@/building-blocks/infrastructure/database";

export const userTestingRepository = {
    findById(id: string) {
        return prisma.user.findUnique({ where: { id } });
    },
    findByEmail(email: string) {
        return prisma.user.findUnique({
            where: { email: email.toLowerCase() },
        });
    },
    // Holds the user's row lock in an open transaction until released, so
    // saves started meanwhile queue up behind it.
    async lockRow(id: string) {
        let markLocked!: (holderPid: number) => void;
        let releaseLock!: () => void;
        const locked = new Promise<number>((resolve) => {
            markLocked = resolve;
        });
        const lockReleased = new Promise<void>((resolve) => {
            releaseLock = resolve;
        });

        const transaction = prisma.$transaction(async (transactionClient) => {
            const [{ holderPid }] = await transactionClient.$queryRaw<
                { holderPid: number }[]
            >`SELECT pg_backend_pid() AS "holderPid" FROM "user" WHERE "id" = ${id}::uuid FOR UPDATE`;
            markLocked(holderPid);
            await lockReleased;
        });

        const holderPid = await Promise.race([
            locked,
            transaction.then(() => {
                throw new Error("The user row lock ended before it was taken.");
            }),
        ]);

        return {
            holderPid,
            async release() {
                releaseLock();
                await transaction;
            },
        };
    },
    // Follows the chain of waiters: Postgres queues row lock waiters, so only
    // the first is blocked by the holder and each later one by the waiter
    // ahead of it.
    async countQueriesBlockedBy(holderPid: number) {
        const [{ blockedQueries }] = await prisma.$queryRaw<
            { blockedQueries: number }[]
        >`
            WITH RECURSIVE blocked AS (
                SELECT pid FROM pg_stat_activity
                WHERE ${holderPid}::int = ANY(pg_blocking_pids(pid))
                UNION
                SELECT waiting.pid FROM pg_stat_activity waiting
                JOIN blocked ON blocked.pid = ANY(pg_blocking_pids(waiting.pid))
            )
            SELECT count(*)::int AS "blockedQueries" FROM blocked
        `;

        return blockedQueries;
    },
};
