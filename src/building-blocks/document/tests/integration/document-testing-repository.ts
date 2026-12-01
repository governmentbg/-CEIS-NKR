import { prisma } from "../../../infrastructure/database";

// Direct database reads for document integration assertions. Like the shared
// test-repository, these run outside any unit-of-work and use `prisma` directly
// (not getDatabaseClient()), reading the committed state a Server Action left.

export const documentTestingRepository = {
    findById(id: string) {
        return prisma.document.findUnique({ where: { id } });
    },
};
