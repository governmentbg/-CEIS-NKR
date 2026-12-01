import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ConcessionDocument } from "../domain/concession-document";
import { ConcessionDocumentStatus } from "../domain/concession-document-status";
import type { ConcessionDocumentType } from "../domain/concession-document-type";

type ConcessionDocumentRow = Prisma.ConcessionDocumentGetPayload<{
    include: { entries: true };
}>;

function toDomain(row: ConcessionDocumentRow): ConcessionDocument {
    return new ConcessionDocument({
        ...row,
        type: row.type as ConcessionDocumentType,
        status: row.status as ConcessionDocumentStatus,
        entries: row.entries,
    });
}

export const concessionDocumentRepository = {
    async save(concessionDocument: ConcessionDocument): Promise<void> {
        const client = getDatabaseClient();

        if (!concessionDocument.isPersisted) {
            await client.concessionDocument.create({
                data: {
                    id: concessionDocument.id,
                    concessionId: concessionDocument.concessionId,
                    type: concessionDocument.type,
                    description: concessionDocument.description,
                    isPublic: concessionDocument.isPublic,
                    status: concessionDocument.status,
                    sourceConcessionDocumentId:
                        concessionDocument.sourceConcessionDocumentId,
                } satisfies OmitAuditFields<Prisma.ConcessionDocumentUncheckedCreateInput> as Prisma.ConcessionDocumentUncheckedCreateInput,
            });
        } else if (concessionDocument.hasPendingRootChanges) {
            await client.concessionDocument.update({
                data: {
                    description: concessionDocument.description,
                    isPublic: concessionDocument.isPublic,
                    status: concessionDocument.status,
                },
                where: { id: concessionDocument.id },
            });
        }

        // Deactivations are persisted before insertions so the partial unique
        // index on the active entry (one activeUntil IS NULL row per document)
        // is never transiently violated when a new version supersedes another.
        for (const entry of concessionDocument.updatedEntries) {
            await client.concessionDocumentEntry.update({
                data: {
                    activeUntil: entry.activeUntil,
                    isPublic: entry.isPublic,
                },
                where: { id: entry.id },
            });
        }

        for (const entry of concessionDocument.addedEntries) {
            await client.concessionDocumentEntry.create({
                data: {
                    id: entry.id,
                    concessionDocumentId: entry.concessionDocumentId,
                    documentId: entry.documentId,
                    activeUntil: entry.activeUntil,
                    isPublic: entry.isPublic,
                    sourceConcessionDocumentEntryId:
                        entry.sourceConcessionDocumentEntryId,
                } satisfies OmitAuditFields<Prisma.ConcessionDocumentEntryUncheckedCreateInput> as Prisma.ConcessionDocumentEntryUncheckedCreateInput,
            });
        }

        concessionDocument.markPersisted();
    },

    async findById(id: string): Promise<ConcessionDocument | null> {
        const row = await getDatabaseClient().concessionDocument.findUnique({
            where: { id },
            include: { entries: true },
        });

        return row ? toDomain(row) : null;
    },

    async findActiveByConcessionAndType(
        concessionId: string,
        type: ConcessionDocumentType,
        options?: { readonly excludeCopiedFromOriginal?: boolean },
    ): Promise<ConcessionDocument | null> {
        const row = await getDatabaseClient().concessionDocument.findFirst({
            where: {
                concessionId,
                type,
                status: ConcessionDocumentStatus.Active,
                ...(options?.excludeCopiedFromOriginal
                    ? { sourceConcessionDocumentId: null }
                    : {}),
            },
            include: { entries: true },
        });

        return row ? toDomain(row) : null;
    },

    async countActiveByConcessionAndType(
        concessionId: string,
        type: ConcessionDocumentType,
        options?: { readonly excludeCopiedFromOriginal?: boolean },
    ): Promise<number> {
        return getDatabaseClient().concessionDocument.count({
            where: {
                concessionId,
                type,
                status: ConcessionDocumentStatus.Active,
                ...(options?.excludeCopiedFromOriginal
                    ? { sourceConcessionDocumentId: null }
                    : {}),
            },
        });
    },

    // Full aggregates (root + entries) for the concession's active documents —
    // what an amendment copies off its original.
    async findAllActiveByConcessionId(
        concessionId: string,
    ): Promise<ConcessionDocument[]> {
        const rows = await getDatabaseClient().concessionDocument.findMany({
            where: { concessionId, status: ConcessionDocumentStatus.Active },
            include: { entries: true },
        });

        return rows.map(toDomain);
    },

    // Full aggregates for every document of a concession regardless of status —
    // apply-back needs the amendment's whole edited set, including the documents
    // it marked deleted, not only the active ones.
    async findAllByConcessionId(
        concessionId: string,
    ): Promise<ConcessionDocument[]> {
        const rows = await getDatabaseClient().concessionDocument.findMany({
            where: { concessionId },
            include: { entries: true },
        });

        return rows.map(toDomain);
    },

    // Re-points a document (its entries ride along) onto another concession — the
    // move apply-back performs for a document added inside an amendment, so it
    // joins the original's set instead of being discarded. A move, not a copy; the
    // shared document blobs are untouched.
    async reassignToConcession(
        id: string,
        concessionId: string,
    ): Promise<void> {
        await getDatabaseClient().concessionDocument.update({
            data: {
                concessionId,
            } satisfies Prisma.ConcessionDocumentUncheckedUpdateInput,
            where: { id },
        });
    },

    // Removes every document (and its entries) owned by a concession, entries
    // first so the FK-restricted document rows can then be deleted. Used to clean
    // up an amendment's copied documents before the amendment row itself is
    // deleted. Returns the ids of the blobs no entry points at any more, for the
    // caller to reclaim: an amendment copy shares its blob with the original entry
    // it was copied from, and a version added inside the amendment keeps its blob
    // once apply-back promotes it onto the original, so only the blobs left
    // unreferenced may be deleted.
    async deleteByConcessionId(concessionId: string): Promise<string[]> {
        const client = getDatabaseClient();

        const [entries, documents] = await Promise.all([
            client.concessionDocumentEntry.findMany({
                select: { id: true, documentId: true },
                where: { concessionDocument: { concessionId } },
            }),
            client.concessionDocument.findMany({
                select: { id: true },
                where: { concessionId },
            }),
        ]);

        for (const entry of entries) {
            await client.concessionDocumentEntry.delete({
                where: { id: entry.id },
            });
        }
        for (const document of documents) {
            await client.concessionDocument.delete({
                where: { id: document.id },
            });
        }

        const documentIds = [
            ...new Set(entries.map((entry) => entry.documentId)),
        ];

        if (documentIds.length === 0) {
            return [];
        }

        const remaining = await client.concessionDocumentEntry.findMany({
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
};
