import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { getDatabaseClient } from "../../infrastructure/database";
import type { ApplicationLogEntry } from "../domain/application-log-entry";

export const applicationLogRepository = {
    async create(entry: ApplicationLogEntry): Promise<void> {
        await getDatabaseClient().applicationLogEntry.create({
            data: {
                id: entry.id,
                moduleType: entry.moduleType,
                operationType: entry.operationType,
                createdByUserId: entry.createdByUserId,
                context:
                    entry.context === null
                        ? Prisma.JsonNull
                        : (entry.context as Prisma.InputJsonValue),
                ipAddress: entry.ipAddress,
            },
        });
    },
};
