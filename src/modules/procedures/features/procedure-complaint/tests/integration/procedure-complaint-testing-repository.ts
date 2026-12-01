import { prisma } from "@/building-blocks/infrastructure/database";

import type { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";

// Direct database reads for procedure-complaint integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state a Server
// Action left.

export const procedureComplaintTestingRepository = {
    findById(id: string) {
        return prisma.procedureComplaint.findUnique({ where: { id } });
    },
    findByProcedureId(procedureId: string) {
        return prisma.procedureComplaint.findMany({
            where: { procedureId },
            orderBy: { createdAt: "asc" },
        });
    },
    findAdditionalDocuments(procedureComplaintId: string) {
        return prisma.procedureComplaintAdditionalDocument.findMany({
            where: { procedureComplaintId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDecisions(procedureComplaintId: string) {
        return prisma.procedureComplaintDecision.findMany({
            where: { procedureComplaintId },
            orderBy: { createdAt: "asc" },
        });
    },
    // No action moves a published complaint back, so the public download specs
    // that prove an unpublished complaint hides its decisions set the status
    // directly.
    async setStatus(id: string, status: ProcedureComplaintStatus) {
        await prisma.procedureComplaint.update({
            where: { id },
            data: { status },
        });
    },
};
