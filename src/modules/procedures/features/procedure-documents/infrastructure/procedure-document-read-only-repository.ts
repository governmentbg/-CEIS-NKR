import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ProcedureStatus } from "../../procedure";
import { ProcedureDocumentStatus } from "../domain/procedure-document-status";
import type { ProcedureDocumentType } from "../domain/procedure-document-type";

export type ProcedureDocumentVersionItem = {
    readonly entryId: string;
    readonly documentId: string;
    readonly documentName: string;
    readonly isActive: boolean;
    readonly isPublic: boolean;
    readonly createdAt: Date;
};

export type ProcedureDocumentListItem = {
    readonly id: string;
    readonly type: ProcedureDocumentType;
    readonly description: string;
    readonly isPublic: boolean;
    readonly versions: ProcedureDocumentVersionItem[];
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

export type ProcedureDocumentComparisonEntry = {
    readonly documentId: string;
    readonly documentName: string;
    readonly isActive: boolean;
    readonly sourceProcedureDocumentEntryId: string | null;
    readonly createdAt: Date;
};

export type ProcedureDocumentComparisonItem = {
    readonly id: string;
    readonly type: ProcedureDocumentType;
    readonly description: string;
    readonly status: ProcedureDocumentStatus;
    readonly sourceProcedureDocumentId: string | null;
    readonly entries: readonly ProcedureDocumentComparisonEntry[];
};

export type ProcedureDocumentEntryDownloadTarget = {
    readonly procedureId: string;
    readonly procedureDocumentId: string;
    readonly procedureStatus: ProcedureStatus;
    readonly documentStatus: ProcedureDocumentStatus;
    readonly documentIsPublic: boolean;
    readonly entryIsPublic: boolean;
    readonly documentId: string;
};

export const procedureDocumentReadOnlyRepository = {
    async findEntryDownloadTargetById(
        procedureDocumentEntryId: string,
    ): Promise<ProcedureDocumentEntryDownloadTarget | null> {
        const row = await getDatabaseClient().procedureDocumentEntry.findUnique(
            {
                where: { id: procedureDocumentEntryId },
                select: {
                    procedureDocumentId: true,
                    documentId: true,
                    isPublic: true,
                    procedureDocument: {
                        select: {
                            procedureId: true,
                            isPublic: true,
                            status: true,
                            procedure: { select: { status: true } },
                        },
                    },
                },
            },
        );

        if (!row) {
            return null;
        }

        return {
            procedureId: row.procedureDocument.procedureId,
            procedureDocumentId: row.procedureDocumentId,
            procedureStatus: row.procedureDocument.procedure
                .status as ProcedureStatus,
            documentStatus: row.procedureDocument
                .status as ProcedureDocumentStatus,
            documentIsPublic: row.procedureDocument.isPublic,
            entryIsPublic: row.isPublic,
            documentId: row.documentId,
        };
    },

    async findActiveTypes(
        procedureId: string,
    ): Promise<ProcedureDocumentType[]> {
        const rows = await getDatabaseClient().procedureDocument.findMany({
            where: {
                procedureId,
                status: ProcedureDocumentStatus.Active,
            },
            distinct: ["type"],
            select: { type: true },
        });

        return rows.map((row) => row.type as ProcedureDocumentType);
    },

    async hasActiveDocumentChangedInAmendment(
        amendmentProcedureId: string,
    ): Promise<boolean> {
        const changedDocument =
            await getDatabaseClient().procedureDocument.findFirst({
                where: {
                    procedureId: amendmentProcedureId,
                    status: ProcedureDocumentStatus.Active,
                    OR: [
                        { sourceProcedureDocumentId: null },
                        {
                            entries: {
                                some: { sourceProcedureDocumentEntryId: null },
                            },
                        },
                    ],
                },
                select: { id: true },
            });

        return changedDocument !== null;
    },

    async findActiveByProcedureId(
        procedureId: string,
        options?: { readonly onlyPublic?: boolean },
    ): Promise<ProcedureDocumentListItem[]> {
        const rows = await getDatabaseClient().procedureDocument.findMany({
            where: {
                procedureId,
                status: ProcedureDocumentStatus.Active,
                ...(options?.onlyPublic ? { isPublic: true } : {}),
            },
            select: {
                id: true,
                type: true,
                description: true,
                isPublic: true,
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
                    type: row.type as ProcedureDocumentType,
                    description: row.description,
                    isPublic: row.isPublic,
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

    // Every document of a procedure, including deleted ones and the amendment
    // lineage FKs — unlike findActiveByProcedureId (documents tab: active only,
    // no lineage), this backs the amendment comparison, which must see a
    // document an amendment deleted and must match amendment copies back to
    // the originals they came from.
    async findAllForAmendmentComparison(
        procedureId: string,
    ): Promise<ProcedureDocumentComparisonItem[]> {
        const rows = await getDatabaseClient().procedureDocument.findMany({
            where: { procedureId },
            select: {
                id: true,
                type: true,
                description: true,
                status: true,
                sourceProcedureDocumentId: true,
                entries: {
                    select: {
                        documentId: true,
                        activeUntil: true,
                        sourceProcedureDocumentEntryId: true,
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
            type: row.type as ProcedureDocumentType,
            description: row.description,
            status: row.status as ProcedureDocumentStatus,
            sourceProcedureDocumentId: row.sourceProcedureDocumentId,
            entries: row.entries.map((entry) => ({
                documentId: entry.documentId,
                documentName: documentNamesById.get(entry.documentId) ?? "",
                isActive: entry.activeUntil === null,
                sourceProcedureDocumentEntryId:
                    entry.sourceProcedureDocumentEntryId,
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
