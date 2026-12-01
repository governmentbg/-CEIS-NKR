import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";

export const sessionRepository = {
    async deleteAllForUser(userId: string): Promise<void> {
        await getDatabaseClient().session.deleteMany({
            where: { userId },
        });
    },

    async clearActiveOrganizationFromUserSessions(
        userId: string,
        organizationId: string,
    ): Promise<void> {
        await getDatabaseClient().session.updateMany({
            data: {
                activeOrganizationId: null,
                activeOrganizationType: null,
            },
            where: {
                userId,
                activeOrganizationId: organizationId,
            },
        });
    },
};
