import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for public-content integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state a Server
// Action left.

export const publicContentTestingRepository = {
    findContentPageById(id: string) {
        return prisma.contentPage.findUnique({ where: { id } });
    },
};
