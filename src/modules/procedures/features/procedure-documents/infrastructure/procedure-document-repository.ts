import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedureDocument } from "../domain/procedure-document";
import { ProcedureDocumentStatus } from "../domain/procedure-document-status";
import type { ProcedureDocumentType } from "../domain/procedure-document-type";

type ProcedureDocumentRow = Prisma.ProcedureDocumentGetPayload<{
    include: { entries: true };
}>;

function toDomain(row: ProcedureDocumentRow): ProcedureDocument {
    return new ProcedureDocument({
        ...row,
        type: row.type as ProcedureDocumentType,
        status: row.status as ProcedureDocumentStatus,
        entries: row.entries,
    });
}

export const procedureDocumentRepository = {
    async save(procedureDocument: ProcedureDocument): Promise<void> {
        const client = getDatabaseClient();

        if (!procedureDocument.isPersisted) {
            await client.procedureDocument.create({
                data: {
                    id: procedureDocument.id,
                    procedureId: procedureDocument.procedureId,
                    type: procedureDocument.type,
                    description: procedureDocument.description,
                    isPublic: procedureDocument.isPublic,
                    status: procedureDocument.status,
                    sourceProcedureDocumentId:
                        procedureDocument.sourceProcedureDocumentId,
                } satisfies OmitAuditFields<Prisma.ProcedureDocumentUncheckedCreateInput> as Prisma.ProcedureDocumentUncheckedCreateInput,
            });
        } else if (procedureDocument.hasPendingRootChanges) {
            await client.procedureDocument.update({
                data: {
                    description: procedureDocument.description,
                    isPublic: procedureDocument.isPublic,
                    status: procedureDocument.status,
                },
                where: { id: procedureDocument.id },
            });
        }

        // Deactivations are persisted before insertions so the partial unique
        // index on the active entry (one activeUntil IS NULL row per document)
        // is never transiently violated when a new version supersedes another.
        for (const entry of procedureDocument.updatedEntries) {
            await client.procedureDocumentEntry.update({
                data: {
                    activeUntil: entry.activeUntil,
                    isPublic: entry.isPublic,
                },
                where: { id: entry.id },
            });
        }

        for (const entry of procedureDocument.addedEntries) {
            await client.procedureDocumentEntry.create({
                data: {
                    id: entry.id,
                    procedureDocumentId: entry.procedureDocumentId,
                    documentId: entry.documentId,
                    activeUntil: entry.activeUntil,
                    isPublic: entry.isPublic,
                    sourceProcedureDocumentEntryId:
                        entry.sourceProcedureDocumentEntryId,
                } satisfies OmitAuditFields<Prisma.ProcedureDocumentEntryUncheckedCreateInput> as Prisma.ProcedureDocumentEntryUncheckedCreateInput,
            });
        }
    },

    async findById(id: string): Promise<ProcedureDocument | null> {
        const row = await getDatabaseClient().procedureDocument.findUnique({
            where: { id },
            include: { entries: true },
        });

        return row ? toDomain(row) : null;
    },

    // Full aggregates (root + entries) for every active document of a procedure,
    // regardless of type — the source set an amendment copies from. Unlike
    // `findActiveByProcedureAndType`, which is scoped to a single type.
    async findAllActiveByProcedureId(
        procedureId: string,
    ): Promise<ProcedureDocument[]> {
        const rows = await getDatabaseClient().procedureDocument.findMany({
            where: {
                procedureId,
                status: ProcedureDocumentStatus.Active,
            },
            include: { entries: true },
        });

        return rows.map(toDomain);
    },

    // Full aggregates (root + entries) for every document of a procedure
    // regardless of status — apply-back needs the amendment's whole edited set,
    // including documents it marked deleted, not only the active ones that
    // `findAllActiveByProcedureId` returns.
    async findAllByProcedureId(
        procedureId: string,
    ): Promise<ProcedureDocument[]> {
        const rows = await getDatabaseClient().procedureDocument.findMany({
            where: { procedureId },
            include: { entries: true },
        });

        return rows.map(toDomain);
    },

    // Re-points a document (its entries ride along) onto another procedure — the
    // move apply-back performs for a document newly added inside an amendment, so
    // it joins the original's set instead of being discarded. A move, not a copy;
    // the shared document blobs are untouched.
    async reassignToProcedure(id: string, procedureId: string): Promise<void> {
        await getDatabaseClient().procedureDocument.update({
            data: {
                procedureId,
            } satisfies Prisma.ProcedureDocumentUncheckedUpdateInput,
            where: { id },
        });
    },

    // Removes every document (and its entries) owned by a procedure, entries
    // first so the FK-restricted document rows can then be deleted. Used to
    // clean up an amendment's copied documents before the amendment row is
    // deleted on discard. Returns the ids of the blobs no entry points at any
    // more, for the caller to reclaim: an amendment copy shares its blob with
    // the original entry it was copied from, and a version added inside the
    // amendment keeps its blob once apply-back promotes it onto the original,
    // so only the blobs left unreferenced may be deleted.
    async deleteByProcedureId(procedureId: string): Promise<string[]> {
        const client = getDatabaseClient();

        const [entries, documents] = await Promise.all([
            client.procedureDocumentEntry.findMany({
                select: { id: true, documentId: true },
                where: { procedureDocument: { procedureId } },
            }),
            client.procedureDocument.findMany({
                select: { id: true },
                where: { procedureId },
            }),
        ]);

        for (const entry of entries) {
            await client.procedureDocumentEntry.delete({
                where: { id: entry.id },
            });
        }
        for (const document of documents) {
            await client.procedureDocument.delete({
                where: { id: document.id },
            });
        }

        const documentIds = [
            ...new Set(entries.map((entry) => entry.documentId)),
        ];

        if (documentIds.length === 0) {
            return [];
        }

        const remaining = await client.procedureDocumentEntry.findMany({
            select: { documentId: true },
            where: { documentId: { in: documentIds } },
            distinct: ["documentId"],
        });
        const stillReferenced = new Set(
            remaining.map((entry) => entry.documentId),
        );

        return documentIds.filter(
            (documentId) => !stillReferenced.has(documentId),
        );
    },

    async findActiveByProcedureAndType(
        procedureId: string,
        type: ProcedureDocumentType,
    ): Promise<ProcedureDocument | null> {
        const row = await getDatabaseClient().procedureDocument.findFirst({
            where: {
                procedureId,
                type,
                status: ProcedureDocumentStatus.Active,
            },
            include: { entries: true },
        });

        return row ? toDomain(row) : null;
    },

    async countActiveByProcedureAndType(
        procedureId: string,
        type: ProcedureDocumentType,
    ): Promise<number> {
        return getDatabaseClient().procedureDocument.count({
            where: {
                procedureId,
                type,
                status: ProcedureDocumentStatus.Active,
            },
        });
    },
};
