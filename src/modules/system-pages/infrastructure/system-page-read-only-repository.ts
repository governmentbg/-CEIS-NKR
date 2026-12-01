import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import type { SystemPageType } from "../domain/system-page-type";
import type { SystemPageContent, SystemPageSummary } from "./models";

const systemPageSummarySelect = {
    type: true,
    updatedAt: true,
} satisfies Prisma.SystemPageSelect;

const systemPageContentSelect = {
    type: true,
    htmlContent: true,
    updatedAt: true,
} satisfies Prisma.SystemPageSelect;

export const systemPageReadOnlyRepository = {
    // Returns only the types that have been saved at least once. Callers list
    // the full set of pages from `systemPageTypes` and treat a missing summary
    // as "not authored yet".
    async findAllSummaries(): Promise<readonly SystemPageSummary[]> {
        return getDatabaseClient().systemPage.findMany({
            select: systemPageSummarySelect,
        });
    },

    async findContentByType(
        type: SystemPageType,
    ): Promise<SystemPageContent | null> {
        return getDatabaseClient().systemPage.findUnique({
            select: systemPageContentSelect,
            where: { type },
        });
    },
};
