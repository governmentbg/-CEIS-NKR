import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DatabaseClient } from "../../transaction-context";

const globalForTransactionContext = globalThis as unknown as {
    transactionContext?: AsyncLocalStorage<DatabaseClient>;
};

const transaction = { label: "transaction" } as unknown as DatabaseClient;

let previousStorage: AsyncLocalStorage<DatabaseClient> | undefined;

beforeEach(() => {
    previousStorage = globalForTransactionContext.transactionContext;
});

afterEach(() => {
    globalForTransactionContext.transactionContext = previousStorage;
    vi.resetModules();
});

describe("transactionContext", () => {
    describe("success", () => {
        it("returns undefined from getCurrentTransaction outside a transaction context", async () => {
            // Arrange
            const { getCurrentTransaction } = await import(
                "../../transaction-context"
            );

            // Act
            const currentTransaction = getCurrentTransaction();

            // Assert
            expect(currentTransaction).toBeUndefined();
        });

        it("exposes the transaction inside runInTransactionContext", async () => {
            // Arrange
            const { getCurrentTransaction, runInTransactionContext } =
                await import("../../transaction-context");

            // Act
            const observedTransaction = await runInTransactionContext(
                transaction,
                async () => getCurrentTransaction(),
            );

            // Assert
            expect(observedTransaction).toBe(transaction);
        });

        it("reuses a transaction context already registered on globalThis", async () => {
            // Arrange
            const existingStorage = new AsyncLocalStorage<DatabaseClient>();
            globalForTransactionContext.transactionContext = existingStorage;
            vi.resetModules();
            const { runInTransactionContext } = await import(
                "../../transaction-context"
            );

            // Act
            const observedTransaction = await runInTransactionContext(
                transaction,
                async () => existingStorage.getStore(),
            );

            // Assert
            expect(observedTransaction).toBe(transaction);
            expect(globalForTransactionContext.transactionContext).toBe(
                existingStorage,
            );
        });
    });
});
