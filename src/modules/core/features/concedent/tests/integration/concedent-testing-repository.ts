import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for concedent integration assertions. Like the shared
// test-repository, these run outside any unit-of-work and use `prisma` directly
// (not getDatabaseClient()), reading the committed state a Server Action left.

export const concedentTestingRepository = {
    findById(concedentId: string) {
        return prisma.concedent.findUnique({ where: { id: concedentId } });
    },
    findByOrganizationName(organizationName: string) {
        return prisma.concedent.findFirst({ where: { organizationName } });
    },
    findContactDetailsByConcedentId(concedentId: string) {
        return prisma.concedentContactDetails.findMany({
            where: { concedentId },
            orderBy: { type: "asc" },
        });
    },
};
