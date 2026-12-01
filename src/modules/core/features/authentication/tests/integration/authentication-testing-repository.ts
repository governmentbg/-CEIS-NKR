import { prisma } from "@/building-blocks/infrastructure/database";

export const authenticationTestingRepository = {
    countSessions(userId: string) {
        return prisma.session.count({ where: { userId } });
    },
    findCredentialAccount(userId: string) {
        return prisma.account.findFirst({
            where: { userId, providerId: "credential" },
        });
    },
};
