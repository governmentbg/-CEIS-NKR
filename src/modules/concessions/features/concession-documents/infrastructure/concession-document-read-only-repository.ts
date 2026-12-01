import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ConcessionStatus } from "../../concession";
import { ConcessionDocumentStatus } from "../domain/concession-document-status";
import type { ConcessionDocumentType } from "../domain/concession-document-type";

export type ConcessionDocumentVersionItem = {
    readonly entryId: string;
    readonly documentId: string;
    readonly documentName: string;
    readonly isActive: boolean;
    readonly isPublic: boolean;
    readonly createdAt: Date;
};

export type ConcessionDocumentListItem = {
    readonly id: string;
    readonly type: ConcessionDocumentType;
    readonly description: string;
    readonly isPublic: boolean;
    readonly sourceConcessionDocumentId: string | null;
    readonly versions: ConcessionDocumentVersionItem[];
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

export type ConcessionDocumentComparisonEntry = {
    readonly documentId: string;
    readonly documentName: string;
    readonly isActive: boolean;
    readonly sourceConcessionDocumentEntryId: string | null;
    readonly createdAt: Date;
};

export type ConcessionDocumentComparisonItem = {
    readonly id: string;
    readonly type: ConcessionDocumentType;
    readonly description: string;
    readonly status: ConcessionDocumentStatus;
    readonly sourceConcessionDocumentId: string | null;
    readonly entries: readonly ConcessionDocumentComparisonEntry[];
};

export type ConcessionDocumentEntryDownloadTarget = {
    readonly concessionId: string;
    readonly concessionDocumentId: string;
    readonly concessionStatus: ConcessionStatus;
    readonly concessionPublicationNumber: string | null;
    readonly documentStatus: ConcessionDocumentStatus;
    readonly documentIsPublic: boolean;
    readonly entryIsPublic: boolean;
    readonly documentId: string;
};

export const concessionDocumentReadOnlyRepository = {
    async findActiveTypes(
        concessionId: string,
        options?: { readonly excludeCopiedFromOriginal?: boolean },
    ): Promise<ConcessionDocumentType[]> {
        const rows = await getDatabaseClient().concessionDocument.findMany({
            where: {
                concessionId,
                status: ConcessionDocumentStatus.Active,
                ...(options?.excludeCopiedFromOriginal
                    ? { sourceConcessionDocumentId: null }
                    : {}),
            },
            distinct: ["type"],
            select: { type: true },
        });

        return rows.map((row) => row.type as ConcessionDocumentType);
    },

    async findEntryDownloadTargetById(
        concessionDocumentEntryId: string,
    ): Promise<ConcessionDocumentEntryDownloadTarget | null> {
        const row =
            await getDatabaseClient().concessionDocumentEntry.findUnique({
                where: { id: concessionDocumentEntryId },
                select: {
                    concessionDocumentId: true,
                    documentId: true,
                    isPublic: true,
                    concessionDocument: {
                        select: {
                            concessionId: true,
                            isPublic: true,
                            status: true,
                            concession: {
                                select: {
                                    status: true,
                                    publicationNumber: true,
                                },
                            },
                        },
                    },
                },
            });

        if (!row) {
            return null;
        }

        return {
            concessionId: row.concessionDocument.concessionId,
            concessionDocumentId: row.concessionDocumentId,
            concessionStatus: row.concessionDocument.concession
                .status as ConcessionStatus,
            concessionPublicationNumber:
                row.concessionDocument.concession.publicationNumber,
            documentStatus: row.concessionDocument
                .status as ConcessionDocumentStatus,
            documentIsPublic: row.concessionDocument.isPublic,
            entryIsPublic: row.isPublic,
            documentId: row.documentId,
        };
    },

    async findActiveByConcessionId(
        concessionId: string,
        options?: { readonly onlyPublic?: boolean },
    ): Promise<ConcessionDocumentListItem[]> {
        const rows = await getDatabaseClient().concessionDocument.findMany({
            where: {
                concessionId,
                status: ConcessionDocumentStatus.Active,
                ...(options?.onlyPublic ? { isPublic: true } : {}),
            },
            select: {
                id: true,
                type: true,
                description: true,
                isPublic: true,
                sourceConcessionDocumentId: true,
                createdAt: true,
                updatedAt: true,
                entries: {
                    ...(options?.onlyPublic
                        ? { where: { isPublic: true } }
                        : {}),
                    select: {
                        id: true,
                        documentId: true,
                        activeUntil: true,
                        isPublic: true,
                        createdAt: true,
                    },
                    orderBy: { createdAt: "desc" },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        const documentIds = rows.flatMap((row) =>
            row.entries.map((entry) => entry.documentId),
        );
        const documentNamesById = await findDocumentNamesById(documentIds);

        return rows.flatMap((row) => {
            if (row.entries.length === 0) {
                return [];
            }

            return [
                {
                    id: row.id,
                    type: row.type as ConcessionDocumentType,
                    description: row.description,
                    isPublic: row.isPublic,
                    sourceConcessionDocumentId: row.sourceConcessionDocumentId,
                    versions: row.entries.map((entry) => ({
                        entryId: entry.id,
                        documentId: entry.documentId,
                        documentName:
                            documentNamesById.get(entry.documentId) ?? "",
                        isActive: entry.activeUntil === null,
                        isPublic: entry.isPublic,
                        createdAt: entry.createdAt,
                    })),
                    createdAt: row.createdAt,
                    updatedAt: row.updatedAt,
                },
            ];
        });
    },

    // Every document of a concession, including deleted ones and the amendment
    // lineage FKs — unlike findActiveByConcessionId (documents tab: active only,
    // no lineage), this backs the amendment comparison, which must see a
    // document an amendment deleted and must match amendment copies back to the
    // originals they came from.
    async findAllForAmendmentComparison(
        concessionId: string,
    ): Promise<ConcessionDocumentComparisonItem[]> {
        const rows = await getDatabaseClient().concessionDocument.findMany({
            where: { concessionId },
            select: {
                id: true,
                type: true,
                description: true,
                status: true,
                sourceConcessionDocumentId: true,
                entries: {
                    select: {
                        documentId: true,
                        activeUntil: true,
                        sourceConcessionDocumentEntryId: true,
                        createdAt: true,
                    },
                    orderBy: { createdAt: "desc" },
                },
            },
            orderBy: { createdAt: "asc" },
        });

        const documentIds = rows.flatMap((row) =>
            row.entries.map((entry) => entry.documentId),
        );
        const documentNamesById = await findDocumentNamesById(documentIds);

        return rows.map((row) => ({
            id: row.id,
            type: row.type as ConcessionDocumentType,
            description: row.description,
            status: row.status as ConcessionDocumentStatus,
            sourceConcessionDocumentId: row.sourceConcessionDocumentId,
            entries: row.entries.map((entry) => ({
                documentId: entry.documentId,
                documentName: documentNamesById.get(entry.documentId) ?? "",
                isActive: entry.activeUntil === null,
                sourceConcessionDocumentEntryId:
                    entry.sourceConcessionDocumentEntryId,
                createdAt: entry.createdAt,
            })),
        }));
    },
};

// The Document back-relation is @ignore'd on module models (Document is a
// building-block), so the current file name is resolved with a separate lookup
// rather than a relation traversal.
async function findDocumentNamesById(
    documentIds: readonly string[],
): Promise<Map<string, string>> {
    if (documentIds.length === 0) {
        return new Map();
    }

    const documents = await getDatabaseClient().document.findMany({
        where: { id: { in: [...documentIds] } },
        select: { id: true, name: true },
    });

    return new Map(documents.map((document) => [document.id, document.name]));
}
