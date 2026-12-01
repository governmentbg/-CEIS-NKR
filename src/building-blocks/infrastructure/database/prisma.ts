import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

import { createAuditExtension } from "./audit-extension";
import { createAuditUserExtension } from "./audit-user-extension";
import { createUtcSessionPoolConfig } from "./utc-session-options";

const globalForPrisma = globalThis as unknown as {
    prisma?: PrismaClient;
};

function getPrismaClient() {
    if (!globalForPrisma.prisma) {
        const connectionString = process.env.DATABASE_URL;

        if (!connectionString) {
            throw new Error(
                "DATABASE_URL must be configured before using Prisma.",
            );
        }

        const adapter = new PrismaPg(
            createUtcSessionPoolConfig(connectionString),
        );

        const client = new PrismaClient({ adapter });

        globalForPrisma.prisma = client
            .$extends(createAuditUserExtension())
            .$extends(createAuditExtension(client)) as unknown as PrismaClient;
    }

    return globalForPrisma.prisma;
}

export const prisma = new Proxy({} as PrismaClient, {
    get(_target, property) {
        const client = getPrismaClient();
        const value = client[property as keyof PrismaClient];

        return typeof value === "function" ? value.bind(client) : value;
    },
});
