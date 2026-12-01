import { prisma } from "@/building-blocks/infrastructure/database";

// Direct database reads for termination-decision integration assertions. Like
// the shared test-repository, these run outside any unit-of-work and use
// `prisma` directly (not getDatabaseClient()), reading the committed state a
// Server Action left.

export const terminationDecisionTestingRepository = {
    findById(id: string) {
        return prisma.terminationDecision.findUnique({ where: { id } });
    },
    findByProcedureId(procedureId: string) {
        return prisma.terminationDecision.findUnique({
            where: { procedureId },
        });
    },
    findDocumentsByTerminationDecisionId(terminationDecisionId: string) {
        return prisma.terminationDecisionDocument.findMany({
            where: { terminationDecisionId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDocumentById(id: string) {
        return prisma.document.findUnique({ where: { id } });
    },
};
