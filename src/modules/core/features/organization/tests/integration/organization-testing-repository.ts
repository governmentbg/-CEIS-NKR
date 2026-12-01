import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for organization integration assertions. Like the shared
// test-repository, these run outside any unit-of-work and use `prisma` directly
// (not getDatabaseClient()), reading the committed state a Server Action left.

export const organizationTestingRepository = {
    findById(id: string) {
        return prisma.organization.findUnique({ where: { id } });
    },
    findEmployeeById(id: string) {
        return prisma.employee.findUnique({ where: { id } });
    },
    findInvitationById(id: string) {
        return prisma.invitation.findUnique({ where: { id } });
    },
    findPendingInvitationByEmail(organizationId: string, email: string) {
        return prisma.invitation.findFirst({
            where: {
                organizationId,
                email: email.toLowerCase(),
                status: "pending",
            },
        });
    },
    findEmployeeByUserAndOrganization(userId: string, organizationId: string) {
        return prisma.employee.findFirst({
            where: { userId, organizationId },
        });
    },
};
