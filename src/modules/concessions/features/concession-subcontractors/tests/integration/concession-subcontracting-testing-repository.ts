import { prisma } from "@/building-blocks/infrastructure/database";

export const concessionSubcontractingTestingRepository = {
    findByConcessionId(concessionId: string) {
        return prisma.concessionSubcontracting.findUnique({
            where: { concessionId },
            include: {
                activities: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
            },
        });
    },
    findContractById(id: string) {
        return prisma.concessionSubcontractingContract.findUnique({
            where: { id },
            include: { activities: true },
        });
    },
    findConcessionWriteTimes(concessionId: string) {
        return prisma.concession.findUniqueOrThrow({
            where: { id: concessionId },
            select: {
                updatedAt: true,
                publications: { select: { updatedAt: true } },
            },
        });
    },
    findContractsByConcessionId(concessionId: string) {
        return prisma.concessionSubcontractingContract.findMany({
            where: { concessionId },
            orderBy: { createdAt: "asc" },
        });
    },
};
