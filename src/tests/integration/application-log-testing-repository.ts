import { prisma } from "@/building-blocks/infrastructure/database";
import type { ApplicationLogOperationType } from "@/generated/prisma/client";

// Direct database reads for application-log integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state a write left.

export const applicationLogTestingRepository = {
    // Entries are never cleared between tests, so a lookup is pinned to the
    // operation plus one identifier the acting test owns (the organization,
    // user, concedent or decision it just created).
    findByOperationAndContextValue(input: {
        readonly operationType: ApplicationLogOperationType;
        readonly contextKey: string;
        readonly contextValue: string;
    }) {
        return prisma.applicationLogEntry.findFirst({
            where: {
                operationType: input.operationType,
                context: {
                    path: [input.contextKey],
                    equals: input.contextValue,
                },
            },
        });
    },

    // For entries without a context (log-in, log-out), the acting test pins
    // the lookup to a unique IP address it put on the request instead.
    findByOperationAndIpAddress(input: {
        readonly operationType: ApplicationLogOperationType;
        readonly ipAddress: string;
    }) {
        return prisma.applicationLogEntry.findFirst({
            where: {
                operationType: input.operationType,
                ipAddress: input.ipAddress,
            },
        });
    },

    countByOperationAndContextValue(input: {
        readonly operationType: ApplicationLogOperationType;
        readonly contextKey: string;
        readonly contextValue: string;
    }) {
        return prisma.applicationLogEntry.count({
            where: {
                operationType: input.operationType,
                context: {
                    path: [input.contextKey],
                    equals: input.contextValue,
                },
            },
        });
    },
};
