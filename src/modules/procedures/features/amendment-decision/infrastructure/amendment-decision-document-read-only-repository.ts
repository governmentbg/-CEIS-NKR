import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { AmendmentDecisionDocumentStatus } from "../domain/amendment-decision-document-status";

export type AmendmentDecisionDocumentReference = {
    readonly id: string;
    readonly amendmentDecisionId: string;
    readonly documentId: string;
    readonly publicationDocumentId: string | null;
};

export type AmendmentDecisionDocumentListItem = {
    readonly id: string;
    readonly status: AmendmentDecisionDocumentStatus;
    readonly documentId: string;
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

export const amendmentDecisionDocumentReadOnlyRepository = {
    async findReferenceById(
        id: string,
    ): Promise<AmendmentDecisionDocumentReference | null> {
        return getDatabaseClient().amendmentDecisionDocument.findUnique({
            where: { id },
            select: {
                id: true,
                amendmentDecisionId: true,
                documentId: true,
                publicationDocumentId: true,
            },
        });
    },

    async findActiveReference(
        amendmentDecisionId: string,
    ): Promise<AmendmentDecisionDocumentReference | null> {
        return getDatabaseClient().amendmentDecisionDocument.findFirst({
            where: {
                amendmentDecisionId,
                status: AmendmentDecisionDocumentStatus.Active,
            },
            select: {
                id: true,
                amendmentDecisionId: true,
                documentId: true,
                publicationDocumentId: true,
            },
            orderBy: { createdAt: "desc" },
        });
    },

    async findAllByAmendmentDecisionId(
        amendmentDecisionId: string,
    ): Promise<AmendmentDecisionDocumentListItem[]> {
        const rows =
            await getDatabaseClient().amendmentDecisionDocument.findMany({
                where: { amendmentDecisionId },
                select: {
                    id: true,
                    status: true,
                    documentId: true,
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: { createdAt: "desc" },
            });

        return rows.map((row) => ({
            id: row.id,
            status: row.status as AmendmentDecisionDocumentStatus,
            documentId: row.documentId,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
        }));
    },
};
