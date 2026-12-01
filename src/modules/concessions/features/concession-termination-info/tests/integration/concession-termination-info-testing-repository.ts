import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for termination information integration assertions.
// Like the shared test-repository, these run outside any unit-of-work and use
// `prisma` directly (not getDatabaseClient()), reading the committed state a
// Server Action left.
export const concessionTerminationInfoTestingRepository = {
    findById(id: string) {
        return prisma.concessionTerminationInfo.findUnique({ where: { id } });
    },
    findByConcessionId(concessionId: string) {
        return prisma.concessionTerminationInfo.findUnique({
            where: { concessionId },
        });
    },
    findDocumentsByTerminationInfoId(concessionTerminationInfoId: string) {
        return prisma.concessionTerminationInfoDocument.findMany({
            where: { concessionTerminationInfoId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDocumentById(documentId: string) {
        return prisma.document.findUnique({ where: { id: documentId } });
    },
    findDocumentIdsByScopeId(scopeId: string) {
        return prisma.document
            .findMany({ where: { scopeId }, select: { id: true } })
            .then((rows) => rows.map((row) => row.id));
    },
    findApplicationLogOperationTypes(terminationInfoId: string) {
        return prisma.applicationLogEntry
            .findMany({
                where: {
                    context: {
                        path: ["terminationInfoId"],
                        equals: terminationInfoId,
                    },
                },
                orderBy: { createdAt: "asc" },
                select: { operationType: true },
            })
            .then((rows) => rows.map((row) => row.operationType));
    },
};
