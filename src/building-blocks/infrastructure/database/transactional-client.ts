import "server-only";

import type { PrismaClient } from "@/generated/prisma/client";

import { getDatabaseClient } from "./unit-of-work";

// Better Auth is handed one client when its instance is created and resolves
// `client[model]` again on every operation, so the only way for its writes to
// join an ambient unit of work is a client that re-resolves on each property
// access. Inside a transaction the resolved client has no `$transaction`, which
// is what makes the adapter run its multi-statement operations directly on the
// transaction instead of opening a nested one.
export const transactionalPrisma = new Proxy({} as PrismaClient, {
    get(_target, property) {
        const client = getDatabaseClient() as PrismaClient;
        const value = client[property as keyof PrismaClient];

        return typeof value === "function" ? value.bind(client) : value;
    },
});
