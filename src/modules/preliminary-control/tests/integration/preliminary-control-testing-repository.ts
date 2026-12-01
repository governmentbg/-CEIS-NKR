import { prisma } from "@/building-blocks/infrastructure/database";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../../domain/procedure-batch-preliminary-control-document-type";

// Direct database reads for preliminary-control integration assertions. Like
// the shared test-repository, these run outside any unit-of-work and use
// `prisma` directly (not getDatabaseClient()), reading the committed state a
// Server Action left.

export const preliminaryControlTestingRepository = {
    findControl(controlId: string) {
        return prisma.procedureBatchPreliminaryControl.findUnique({
            where: { id: controlId },
        });
    },

    findVersions(
        controlId: string,
        type: ProcedureBatchPreliminaryControlDocumentType,
    ) {
        return prisma.procedureBatchPreliminaryControlDocument.findMany({
            where: { controlId, type },
            orderBy: { versionNumber: "asc" },
        });
    },

    countVersions(controlId: string) {
        return prisma.procedureBatchPreliminaryControlDocument.count({
            where: { controlId },
        });
    },

    async findActiveVersion(
        controlId: string,
        type: ProcedureBatchPreliminaryControlDocumentType,
    ) {
        return prisma.procedureBatchPreliminaryControlDocument.findFirstOrThrow(
            {
                where: { controlId, type, status: "ACTIVE" },
            },
        );
    },

    findPdfDocument(documentId: string) {
        return prisma.document.findUnique({ where: { id: documentId } });
    },
};
