import { prisma } from "@/building-blocks/infrastructure/database";
import type { SystemPageType } from "../../domain/system-page-type";

// Direct database reads for system-pages integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state a Server
// Action left.

export const systemPageTestingRepository = {
    findByType(type: SystemPageType) {
        return prisma.systemPage.findUnique({ where: { type } });
    },

    countByType(type: SystemPageType) {
        return prisma.systemPage.count({ where: { type } });
    },
};
