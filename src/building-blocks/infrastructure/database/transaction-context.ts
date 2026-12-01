import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import type { Prisma } from "@/generated/prisma/client";

export type DatabaseClient = Prisma.TransactionClient;

const globalForTransactionContext = globalThis as unknown as {
    transactionContext?: AsyncLocalStorage<DatabaseClient>;
};

if (!globalForTransactionContext.transactionContext) {
    globalForTransactionContext.transactionContext =
        new AsyncLocalStorage<DatabaseClient>();
}

const transactionContext = globalForTransactionContext.transactionContext;

export function getCurrentTransaction(): DatabaseClient | undefined {
    return transactionContext.getStore();
}

export function runInTransactionContext<T>(
    transaction: DatabaseClient,
    work: () => Promise<T>,
): Promise<T> {
    return transactionContext.run(transaction, work);
}
