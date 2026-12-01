import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";

export const subscriptionConfirmationReadOnlyRepository = {
    async countRecentByIpAddress(
        ipAddress: string,
        since: Date,
    ): Promise<number> {
        return getDatabaseClient().subscriptionConfirmation.count({
            where: { ipAddress, sentAt: { gte: since } },
        });
    },
};
