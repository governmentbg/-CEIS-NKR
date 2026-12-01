import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { AmendmentDecisionDocument } from "../domain/amendment-decision-document";
import { AmendmentDecisionDocumentStatus } from "../domain/amendment-decision-document-status";

type AmendmentDecisionDocumentRow = Prisma.AmendmentDecisionDocumentGetPayload<
    NonNullable<unknown>
>;

function toDomain(
    row: AmendmentDecisionDocumentRow,
): AmendmentDecisionDocument {
    return new AmendmentDecisionDocument({
        ...row,
        status: row.status as AmendmentDecisionDocumentStatus,
    });
}

export const amendmentDecisionDocumentRepository = {
    async create(
        amendmentDecisionDocument: AmendmentDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().amendmentDecisionDocument.create({
            data: {
                id: amendmentDecisionDocument.id,
                amendmentDecisionId:
                    amendmentDecisionDocument.amendmentDecisionId,
                status: amendmentDecisionDocument.status,
                documentId: amendmentDecisionDocument.documentId,
                publicationDocumentId:
                    amendmentDecisionDocument.publicationDocumentId,
            } satisfies OmitAuditFields<Prisma.AmendmentDecisionDocumentUncheckedCreateInput> as Prisma.AmendmentDecisionDocumentUncheckedCreateInput,
        });
    },

    async update(
        amendmentDecisionDocument: AmendmentDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().amendmentDecisionDocument.update({
            data: { status: amendmentDecisionDocument.status },
            where: { id: amendmentDecisionDocument.id },
        });
    },

    async findActive(
        amendmentDecisionId: string,
    ): Promise<AmendmentDecisionDocument | null> {
        const row =
            await getDatabaseClient().amendmentDecisionDocument.findFirst({
                where: {
                    amendmentDecisionId,
                    status: AmendmentDecisionDocumentStatus.Active,
                },
                orderBy: { createdAt: "desc" },
            });

        return row ? toDomain(row) : null;
    },
};
