import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ConcessionaireSelectionDecisionDocumentStatus } from "../domain/concessionaire-selection-decision-document-status";

export type ConcessionaireSelectionDecisionDocumentReference = {
    readonly id: string;
    readonly concessionaireSelectionDecisionId: string;
    readonly documentId: string;
};

export type ConcessionaireSelectionDecisionDocumentListItem = {
    readonly id: string;
    readonly status: ConcessionaireSelectionDecisionDocumentStatus;
    readonly documentId: string;
    readonly createdAt: Date;
    readonly updatedAt: Date;
};

export const concessionaireSelectionDecisionDocumentReadOnlyRepository = {
    async findReferenceById(
        id: string,
    ): Promise<ConcessionaireSelectionDecisionDocumentReference | null> {
        return getDatabaseClient().concessionaireSelectionDecisionDocument.findUnique(
            {
                where: { id },
                select: {
                    id: true,
                    concessionaireSelectionDecisionId: true,
                    documentId: true,
                },
            },
        );
    },

    async findAllByDecisionId(
        concessionaireSelectionDecisionId: string,
    ): Promise<ConcessionaireSelectionDecisionDocumentListItem[]> {
        const rows =
            await getDatabaseClient().concessionaireSelectionDecisionDocument.findMany(
                {
                    where: { concessionaireSelectionDecisionId },
                    select: {
                        id: true,
                        status: true,
                        documentId: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                    orderBy: { createdAt: "desc" },
                },
            );

        return rows.map((row) => ({
            id: row.id,
            status: row.status as ConcessionaireSelectionDecisionDocumentStatus,
            documentId: row.documentId,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
        }));
    },
};
