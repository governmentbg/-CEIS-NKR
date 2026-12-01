import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ConcessionTerminationInfoDocument } from "../domain/concession-termination-info-document";
import { ConcessionTerminationInfoDocumentStatus } from "../domain/concession-termination-info-document-status";

type ConcessionTerminationInfoDocumentRow =
    Prisma.ConcessionTerminationInfoDocumentGetPayload<NonNullable<unknown>>;

function toDomain(
    row: ConcessionTerminationInfoDocumentRow,
): ConcessionTerminationInfoDocument {
    return new ConcessionTerminationInfoDocument({
        ...row,
        status: row.status as ConcessionTerminationInfoDocumentStatus,
    });
}

export const concessionTerminationInfoDocumentRepository = {
    async create(document: ConcessionTerminationInfoDocument): Promise<void> {
        await getDatabaseClient().concessionTerminationInfoDocument.create({
            data: {
                id: document.id,
                concessionTerminationInfoId:
                    document.concessionTerminationInfoId,
                status: document.status,
                documentId: document.documentId,
            } satisfies OmitAuditFields<Prisma.ConcessionTerminationInfoDocumentUncheckedCreateInput> as Prisma.ConcessionTerminationInfoDocumentUncheckedCreateInput,
        });
    },

    async update(document: ConcessionTerminationInfoDocument): Promise<void> {
        await getDatabaseClient().concessionTerminationInfoDocument.update({
            data: { status: document.status },
            where: { id: document.id },
        });
    },

    async findActive(
        concessionTerminationInfoId: string,
    ): Promise<ConcessionTerminationInfoDocument | null> {
        const row =
            await getDatabaseClient().concessionTerminationInfoDocument.findFirst(
                {
                    where: {
                        concessionTerminationInfoId,
                        status: ConcessionTerminationInfoDocumentStatus.Active,
                    },
                    orderBy: { createdAt: "desc" },
                },
            );

        return row ? toDomain(row) : null;
    },
};
