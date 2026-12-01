import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { SystemPage } from "../domain/system-page";
import type { SystemPageType } from "../domain/system-page-type";

export const systemPageRepository = {
    async findByType(type: SystemPageType): Promise<SystemPage | null> {
        const row = await getDatabaseClient().systemPage.findUnique({
            where: { type },
        });

        return row ? new SystemPage(row) : null;
    },

    // Upserts on the unique `type` rather than on `id`, because the first save
    // of a page is what creates its row: there is no seeded row and the caller
    // has no id to address until then.
    async save(systemPage: SystemPage): Promise<void> {
        await getDatabaseClient().systemPage.upsert({
            where: { type: systemPage.type },
            create: {
                id: systemPage.id,
                type: systemPage.type,
                htmlContent: systemPage.htmlContent,
            } satisfies OmitAuditFields<Prisma.SystemPageUncheckedCreateInput> as Prisma.SystemPageUncheckedCreateInput,
            update: {
                htmlContent: systemPage.htmlContent,
            },
        });
    },
};
