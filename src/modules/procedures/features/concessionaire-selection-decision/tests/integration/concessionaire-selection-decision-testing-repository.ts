import { prisma } from "@/building-blocks/infrastructure/database";
import type { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

// Direct database reads for concessionaire-selection-decision integration
// assertions. Like the shared test-repository, these run outside any
// unit-of-work and use `prisma` directly (not getDatabaseClient()), reading the
// committed state a Server Action left.

const concurrencyTokenAdvanceMs = 1_000;

export const concessionaireSelectionDecisionTestingRepository = {
    findById(id: string) {
        return prisma.concessionaireSelectionDecision.findUnique({
            where: { id },
        });
    },
    findByProcedureIdAndKind(
        procedureId: string,
        kind: ConcessionaireSelectionDecisionKind,
    ) {
        return prisma.concessionaireSelectionDecision.findUnique({
            where: { procedureId_kind: { procedureId, kind } },
        });
    },
    findAllByProcedureId(procedureId: string) {
        return prisma.concessionaireSelectionDecision.findMany({
            where: { procedureId },
            orderBy: { kind: "asc" },
        });
    },
    findDocumentsByDecisionId(concessionaireSelectionDecisionId: string) {
        return prisma.concessionaireSelectionDecisionDocument.findMany({
            where: { concessionaireSelectionDecisionId },
            orderBy: { createdAt: "asc" },
        });
    },
    // Reads the base document rows the generated PDF is stored as, which
    // `documentService.createGeneratedDocument` scopes to the decision id.
    // Those are written outside the generation transaction, so only the use
    // case's compensating delete removes them on a failed generation.
    findStoredDocumentsByDecisionId(concessionaireSelectionDecisionId: string) {
        return prisma.document.findMany({
            where: { scopeId: concessionaireSelectionDecisionId },
            orderBy: { createdAt: "asc" },
        });
    },
    // Moves the optimistic-concurrency token forward without touching any
    // business field, standing in for a concurrent writer between the read and
    // the write of the signing flow. Offsets the stored value rather than using
    // `new Date()`, which can land on the same millisecond as a just-created
    // record and leave the token — and so the conflict path — unchanged.
    async advanceConcurrencyToken(id: string) {
        const { updatedAt } =
            await prisma.concessionaireSelectionDecision.findUniqueOrThrow({
                where: { id },
                select: { updatedAt: true },
            });

        await prisma.concessionaireSelectionDecision.update({
            where: { id },
            data: {
                updatedAt: new Date(
                    updatedAt.getTime() + concurrencyTokenAdvanceMs,
                ),
            },
        });
    },
};
