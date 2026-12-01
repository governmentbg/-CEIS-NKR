import { prisma } from "@/building-blocks/infrastructure/database";
import { ProcedureDocumentStatus } from "../../domain/procedure-document-status";

export const procedureDocumentTestingRepository = {
    findById(id: string) {
        return prisma.procedureDocument.findUnique({ where: { id } });
    },
    findByProcedureId(procedureId: string) {
        return prisma.procedureDocument.findMany({
            where: { procedureId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDocumentById(id: string) {
        return prisma.document.findUnique({ where: { id } });
    },
    findEntriesByProcedureDocumentId(procedureDocumentId: string) {
        return prisma.procedureDocumentEntry.findMany({
            where: { procedureDocumentId },
            orderBy: { createdAt: "asc" },
        });
    },
    // Moves a document's own updatedAt without touching any business field, so
    // a change-detection spec can place it inside or outside a window
    // independently of when the fixture was actually created.
    async setUpdatedAt(procedureDocumentId: string, updatedAt: Date) {
        await prisma.procedureDocument.update({
            where: { id: procedureDocumentId },
            data: { updatedAt },
        });
    },
    // An open original takes no deletions outside an amendment, so a spec that
    // needs a deleted document on one places it directly.
    async markDeleted(procedureDocumentId: string) {
        await prisma.procedureDocument.update({
            where: { id: procedureDocumentId },
            data: { status: ProcedureDocumentStatus.Deleted },
        });
    },
    // Only the legacy data migration hides a document or a version; the app
    // offers no way to, so a spec that needs one hidden places it directly.
    async markDocumentPrivate(procedureDocumentId: string) {
        await prisma.procedureDocument.update({
            where: { id: procedureDocumentId },
            data: { isPublic: false },
        });
    },
    async markEntryPrivate(procedureDocumentEntryId: string) {
        await prisma.procedureDocumentEntry.update({
            where: { id: procedureDocumentEntryId },
            data: { isPublic: false },
        });
    },
    // Same as setUpdatedAt above, for one of the document's entries.
    async setEntryUpdatedAt(procedureDocumentEntryId: string, updatedAt: Date) {
        await prisma.procedureDocumentEntry.update({
            where: { id: procedureDocumentEntryId },
            data: { updatedAt },
        });
    },
};
