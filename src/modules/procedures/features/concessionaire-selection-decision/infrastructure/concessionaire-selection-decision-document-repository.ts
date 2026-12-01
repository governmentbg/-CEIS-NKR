import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ConcessionaireSelectionDecisionDocument } from "../domain/concessionaire-selection-decision-document";
import { ConcessionaireSelectionDecisionDocumentStatus } from "../domain/concessionaire-selection-decision-document-status";

type ConcessionaireSelectionDecisionDocumentRow =
    Prisma.ConcessionaireSelectionDecisionDocumentGetPayload<
        NonNullable<unknown>
    >;

function toDomain(
    row: ConcessionaireSelectionDecisionDocumentRow,
): ConcessionaireSelectionDecisionDocument {
    return new ConcessionaireSelectionDecisionDocument({
        ...row,
        status: row.status as ConcessionaireSelectionDecisionDocumentStatus,
    });
}

export const concessionaireSelectionDecisionDocumentRepository = {
    async create(
        document: ConcessionaireSelectionDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().concessionaireSelectionDecisionDocument.create(
            {
                data: {
                    id: document.id,
                    concessionaireSelectionDecisionId:
                        document.concessionaireSelectionDecisionId,
                    status: document.status,
                    documentId: document.documentId,
                } satisfies OmitAuditFields<Prisma.ConcessionaireSelectionDecisionDocumentUncheckedCreateInput> as Prisma.ConcessionaireSelectionDecisionDocumentUncheckedCreateInput,
            },
        );
    },

    async update(
        document: ConcessionaireSelectionDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().concessionaireSelectionDecisionDocument.update(
            {
                data: { status: document.status },
                where: { id: document.id },
            },
        );
    },

    async findActive(
        concessionaireSelectionDecisionId: string,
    ): Promise<ConcessionaireSelectionDecisionDocument | null> {
        const row =
            await getDatabaseClient().concessionaireSelectionDecisionDocument.findFirst(
                {
                    where: {
                        concessionaireSelectionDecisionId,
                        status: ConcessionaireSelectionDecisionDocumentStatus.Active,
                    },
                    orderBy: { createdAt: "desc" },
                },
            );

        return row ? toDomain(row) : null;
    },
};
