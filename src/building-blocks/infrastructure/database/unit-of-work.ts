import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { FailureResult, Result } from "../../domain/result";
import { applicationSpanNames, runWithSpan } from "../telemetry";

import { prisma } from "./prisma";
import {
    type DatabaseClient,
    getCurrentTransaction,
    runInTransactionContext,
} from "./transaction-context";

export type TransactionOptions = {
    isolationLevel?: Prisma.TransactionIsolationLevel;
    maxWait?: number;
    timeout?: number;
};

const defaultTransactionOptions = {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 5_000,
    timeout: 30_000,
} satisfies TransactionOptions;

export function getDatabaseClient(): DatabaseClient {
    return getCurrentTransaction() ?? prisma;
}

export function executeInTransaction<T>(
    work: () => Promise<T>,
    options?: TransactionOptions,
): Promise<T> {
    const existingTransaction = getCurrentTransaction();

    if (existingTransaction) {
        return work();
    }

    const transactionOptions = {
        ...defaultTransactionOptions,
        ...options,
    };

    return runWithSpan(
        applicationSpanNames.databaseTransaction,
        {
            "db.system.name": "postgresql",
            "db.transaction.isolation_level": transactionOptions.isolationLevel,
        },
        () =>
            prisma.$transaction(
                (transaction) => runInTransactionContext(transaction, work),
                transactionOptions,
            ),
    );
}

// A failure result is a normal return value, so it would otherwise commit
// whatever the failing work already wrote. Wrapping the work makes the failure
// roll the transaction back and still surfaces it to the caller as a result.
export async function executeInTransactionForResult<TValue>(
    work: () => Promise<Result<TValue>>,
    options?: TransactionOptions,
): Promise<Result<TValue>> {
    try {
        return await executeInTransaction(async () => {
            const result = await work();

            if (!result.isSuccess) {
                throw new FailedWorkRollback(result);
            }

            return result;
        }, options);
    } catch (error) {
        if (error instanceof FailedWorkRollback) {
            return error.result;
        }

        throw error;
    }
}

class FailedWorkRollback extends Error {
    constructor(readonly result: FailureResult) {
        super("The transaction was rolled back because the work failed.");
    }
}
