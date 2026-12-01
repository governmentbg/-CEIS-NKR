import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { TerminationDecisionDocumentStatus } from "../domain/termination-decision-document-status";
import type { TerminationDecisionDocumentType } from "../domain/termination-decision-document-type";

export type TerminationDecisionDocumentReference = {
    readonly id: string;
    readonly terminationDecisionId: string;
    readonly documentId: string;
};

export type TerminationDecisionDocumentListItem = {
    readonly id: string;
    readonly type: TerminationDecisionDocumentType;
    readonly status: TerminationDecisionDocumentStatus;
    readonly documentId: string;
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

export const terminationDecisionDocumentReadOnlyRepository = {
    async findReferenceById(
        id: string,
    ): Promise<TerminationDecisionDocumentReference | null> {
        return getDatabaseClient().terminationDecisionDocument.findUnique({
            where: { id },
            select: {
                id: true,
                terminationDecisionId: true,
                documentId: true,
            },
        });
    },

    async findAllByTerminationDecisionId(
        terminationDecisionId: string,
    ): Promise<TerminationDecisionDocumentListItem[]> {
        const rows =
            await getDatabaseClient().terminationDecisionDocument.findMany({
                where: { terminationDecisionId },
                select: {
                    id: true,
                    type: true,
                    status: true,
                    documentId: true,
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            });

        return rows.map((row) => ({
            id: row.id,
            type: row.type as TerminationDecisionDocumentType,
            status: row.status as TerminationDecisionDocumentStatus,
            documentId: row.documentId,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
        }));
    },
};
