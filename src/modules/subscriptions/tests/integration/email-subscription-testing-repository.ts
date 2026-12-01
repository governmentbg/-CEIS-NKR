import { prisma } from "@/building-blocks/infrastructure/database";

export const emailSubscriptionTestingRepository = {
    findByEmail(email: string) {
        return prisma.emailSubscription.findUnique({
            where: { email },
            include: { filters: true },
        });
    },

    findById(id: string) {
        return prisma.emailSubscription.findUnique({
            where: { id },
            include: { filters: true },
        });
    },
};
