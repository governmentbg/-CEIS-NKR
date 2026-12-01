import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedureBatchPreliminaryControlDocument } from "../domain/procedure-batch-preliminary-control-document";
import { ProcedureBatchPreliminaryControlDocumentStatus } from "../domain/procedure-batch-preliminary-control-document-status";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";

export const procedureBatchPreliminaryControlDocumentRepository = {
    async findActive(
        controlId: string,
        type: ProcedureBatchPreliminaryControlDocumentType,
    ): Promise<ProcedureBatchPreliminaryControlDocument | null> {
        const row =
            await getDatabaseClient().procedureBatchPreliminaryControlDocument.findFirst(
                {
                    where: {
                        controlId,
                        type,
                        status: ProcedureBatchPreliminaryControlDocumentStatus.Active,
                    },
                },
            );

        return row ? new ProcedureBatchPreliminaryControlDocument(row) : null;
    },

    async findAllByControlId(
        controlId: string,
    ): Promise<ProcedureBatchPreliminaryControlDocument[]> {
        const rows =
            await getDatabaseClient().procedureBatchPreliminaryControlDocument.findMany(
                { where: { controlId } },
            );

        return rows.map(
            (row) => new ProcedureBatchPreliminaryControlDocument(row),
        );
    },

    async createMany(
        documents: readonly ProcedureBatchPreliminaryControlDocument[],
    ): Promise<void> {
        await getDatabaseClient().procedureBatchPreliminaryControlDocument.createMany(
            {
                data: documents.map(
                    (document) =>
                        toCreateData(
                            document,
                        ) as Prisma.ProcedureBatchPreliminaryControlDocumentCreateManyInput,
                ),
            },
        );
    },

    async create(
        document: ProcedureBatchPreliminaryControlDocument,
    ): Promise<void> {
        await getDatabaseClient().procedureBatchPreliminaryControlDocument.create(
            {
                data: toCreateData(
                    document,
                ) as Prisma.ProcedureBatchPreliminaryControlDocumentUncheckedCreateInput,
            },
        );
    },

    async update(
        document: ProcedureBatchPreliminaryControlDocument,
    ): Promise<void> {
        await getDatabaseClient().procedureBatchPreliminaryControlDocument.update(
            {
                where: { id: document.id },
                data: {
                    status: document.status,
                    htmlContent: document.htmlContent,
                    documentId: document.documentId,
                    generatedAt: document.generatedAt,
                },
            },
        );
    },

    async deleteByControlId(controlId: string): Promise<void> {
        await getDatabaseClient().procedureBatchPreliminaryControlDocument.deleteMany(
            { where: { controlId } },
        );
    },
};

function toCreateData(
    document: ProcedureBatchPreliminaryControlDocument,
): OmitAuditFields<Prisma.ProcedureBatchPreliminaryControlDocumentUncheckedCreateInput> {
    return {
        id: document.id,
        controlId: document.controlId,
        type: document.type,
        status: document.status,
        versionNumber: document.versionNumber,
        htmlContent: document.htmlContent,
        documentId: document.documentId,
        generatedAt: document.generatedAt,
    };
}
