import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { TerminationDecisionDocument } from "../domain/termination-decision-document";
import { TerminationDecisionDocumentStatus } from "../domain/termination-decision-document-status";
import type { TerminationDecisionDocumentType } from "../domain/termination-decision-document-type";

type TerminationDecisionDocumentRow =
    Prisma.TerminationDecisionDocumentGetPayload<NonNullable<unknown>>;

function toDomain(
    row: TerminationDecisionDocumentRow,
): TerminationDecisionDocument {
    return new TerminationDecisionDocument({
        ...row,
        type: row.type as TerminationDecisionDocumentType,
        status: row.status as TerminationDecisionDocumentStatus,
    });
}

export const terminationDecisionDocumentRepository = {
    async create(
        terminationDecisionDocument: TerminationDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().terminationDecisionDocument.create({
            data: {
                id: terminationDecisionDocument.id,
                terminationDecisionId:
                    terminationDecisionDocument.terminationDecisionId,
                type: terminationDecisionDocument.type,
                status: terminationDecisionDocument.status,
                documentId: terminationDecisionDocument.documentId,
            } satisfies OmitAuditFields<Prisma.TerminationDecisionDocumentUncheckedCreateInput> as Prisma.TerminationDecisionDocumentUncheckedCreateInput,
        });
    },

    async update(
        terminationDecisionDocument: TerminationDecisionDocument,
    ): Promise<void> {
        await getDatabaseClient().terminationDecisionDocument.update({
            data: { status: terminationDecisionDocument.status },
            where: { id: terminationDecisionDocument.id },
        });
    },

    async findActiveByType(
        terminationDecisionId: string,
        type: TerminationDecisionDocumentType,
    ): Promise<TerminationDecisionDocument | null> {
        const row =
            await getDatabaseClient().terminationDecisionDocument.findFirst({
                where: {
                    terminationDecisionId,
                    type,
                    status: TerminationDecisionDocumentStatus.Active,
                },
            });

        return row ? toDomain(row) : null;
    },
};
