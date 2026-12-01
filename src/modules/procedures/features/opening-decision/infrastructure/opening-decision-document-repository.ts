import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { OpeningDecisionDocument } from "../domain/opening-decision-document";
import { OpeningDecisionDocumentStatus } from "../domain/opening-decision-document-status";
import type { OpeningDecisionDocumentType } from "../domain/opening-decision-document-type";

type OpeningDecisionDocumentRow = Prisma.OpeningDecisionDocumentGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: OpeningDecisionDocumentRow): OpeningDecisionDocument {
    return new OpeningDecisionDocument({
        ...row,
        type: row.type as OpeningDecisionDocumentType,
        status: row.status as OpeningDecisionDocumentStatus,
    });
}

export const openingDecisionDocumentRepository = {
    async create(
        openingDecisionDocument: OpeningDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().openingDecisionDocument.create({
            data: {
                id: openingDecisionDocument.id,
                openingDecisionId: openingDecisionDocument.openingDecisionId,
                type: openingDecisionDocument.type,
                status: openingDecisionDocument.status,
                documentId: openingDecisionDocument.documentId,
                publicationDocumentId:
                    openingDecisionDocument.publicationDocumentId,
            } satisfies OmitAuditFields<Prisma.OpeningDecisionDocumentUncheckedCreateInput> as Prisma.OpeningDecisionDocumentUncheckedCreateInput,
        });
    },

    async update(
        openingDecisionDocument: OpeningDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().openingDecisionDocument.update({
            data: { status: openingDecisionDocument.status },
            where: { id: openingDecisionDocument.id },
        });
    },

    async findActiveByType(
        openingDecisionId: string,
        type: OpeningDecisionDocumentType,
    ): Promise<OpeningDecisionDocument | null> {
        const row = await getDatabaseClient().openingDecisionDocument.findFirst(
            {
                where: {
                    openingDecisionId,
                    type,
                    status: OpeningDecisionDocumentStatus.Active,
                },
            },
        );

        return row ? toDomain(row) : null;
    },

    // Removes every generated version this decision owns, ahead of the decision
    // row itself, so the FK-restricted document rows do not block it. Returns
    // every blob-backed document id these rows pointed at — the generated
    // document and, where the version carries one, the publication snapshot it
    // was generated against — for the caller to reclaim.
    async deleteByOpeningDecisionId(
        openingDecisionId: string,
    ): Promise<string[]> {
        const client = getDatabaseClient();

        const rows = await client.openingDecisionDocument.findMany({
            where: { openingDecisionId },
            select: { id: true, documentId: true, publicationDocumentId: true },
        });

        const documentIds = new Set<string>();
        for (const row of rows) {
            await client.openingDecisionDocument.delete({
                where: { id: row.id },
            });

            documentIds.add(row.documentId);
            if (row.publicationDocumentId) {
                documentIds.add(row.publicationDocumentId);
            }
        }

        return [...documentIds];
    },
};
