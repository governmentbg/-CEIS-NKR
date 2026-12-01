import { prisma } from "@/building-blocks/infrastructure/database";

export const concessionDocumentTestingRepository = {
    findById(id: string) {
        return prisma.concessionDocument.findUnique({ where: { id } });
    },
    findByConcessionId(concessionId: string) {
        return prisma.concessionDocument.findMany({
            where: { concessionId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDocumentById(id: string) {
        return prisma.document.findUnique({ where: { id } });
    },
    findEntriesByConcessionDocumentId(concessionDocumentId: string) {
        return prisma.concessionDocumentEntry.findMany({
            where: { concessionDocumentId },
            orderBy: { createdAt: "asc" },
        });
    },
    async markDocumentPrivate(concessionDocumentId: string) {
        await prisma.concessionDocument.update({
            where: { id: concessionDocumentId },
            data: { isPublic: false },
        });
    },
    async markEntryPrivate(concessionDocumentEntryId: string) {
        await prisma.concessionDocumentEntry.update({
            where: { id: concessionDocumentEntryId },
            data: { isPublic: false },
        });
    },
};
