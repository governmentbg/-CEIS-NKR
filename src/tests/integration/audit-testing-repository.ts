import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for audit-trail integration assertions. Like the shared
// test-repository, these run outside any unit-of-work and use `prisma` directly
// (not getDatabaseClient()), reading the committed state a write left.

export const auditTestingRepository = {
    async findDeletedEntityIds(
        entityName: string,
        entityIds: readonly string[],
    ): Promise<string[]> {
        const entries = await prisma.auditEntry.findMany({
            select: { entityId: true },
            where: {
                action: "DELETE",
                entityName,
                entityId: { in: [...entityIds] },
            },
        });

        return entries.map((entry) => entry.entityId);
    },

    findEntries(entityName: string, entityIds: readonly string[]) {
        return prisma.auditEntry.findMany({
            where: { entityName, entityId: { in: [...entityIds] } },
        });
    },
};
