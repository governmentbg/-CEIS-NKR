import { prisma } from "@/building-blocks/infrastructure/database";

// Reads committed state, outside any unit-of-work, for assertions.
export const closingReportTestingRepository = {
    findByBatchId(batchId: string) {
        return prisma.procedureBatchClosingReport.findUnique({
            where: { batchId },
        });
    },
    findDocumentName(documentId: string) {
        return prisma.document.findUnique({
            where: { id: documentId },
            select: { name: true, scopeId: true },
        });
    },
};
