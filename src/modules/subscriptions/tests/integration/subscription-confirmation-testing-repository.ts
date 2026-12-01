import { prisma } from "@/building-blocks/infrastructure/database";

export const subscriptionConfirmationTestingRepository = {
    findByEmail(email: string) {
        return prisma.subscriptionConfirmation.findUnique({
            where: { email },
        });
    },
};
