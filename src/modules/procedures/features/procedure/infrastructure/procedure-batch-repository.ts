import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedureBatch } from "../domain/procedure-batch";
import { ProcedureBatchStatus } from "../domain/procedure-batch-status";

type ProcedureBatchRow = Prisma.ProcedureBatchGetPayload<NonNullable<unknown>>;

function toDomain(row: ProcedureBatchRow): ProcedureBatch {
    return new ProcedureBatch(row);
}

async function findProcedureBatchById(
    id: string,
): Promise<ProcedureBatch | null> {
    const row = await getDatabaseClient().procedureBatch.findUnique({
        where: { id },
    });

    return row ? toDomain(row) : null;
}

export const procedureBatchRepository = {
    async create(procedureBatch: ProcedureBatch): Promise<ProcedureBatch> {
        const row = await getDatabaseClient().procedureBatch.create({
            data: {
                id: procedureBatch.id,
                publicationNumber: procedureBatch.publicationNumber,
                concedentOrganizationId: procedureBatch.concedentOrganizationId,
                status: procedureBatch.status,
                closingDocumentId: procedureBatch.closingDocumentId,
                closedOn: procedureBatch.closedOn,
                closingReminderSentAt: procedureBatch.closingReminderSentAt,
            } satisfies OmitAuditFields<Prisma.ProcedureBatchUncheckedCreateInput> as Prisma.ProcedureBatchUncheckedCreateInput,
        });

        return toDomain(row);
    },

    async update(procedureBatch: ProcedureBatch): Promise<ProcedureBatch> {
        const row = await getDatabaseClient().procedureBatch.update({
            data: {
                status: procedureBatch.status,
                closingDocumentId: procedureBatch.closingDocumentId,
                closedOn: procedureBatch.closedOn,
                closingReminderSentAt: procedureBatch.closingReminderSentAt,
            },
            where: { id: procedureBatch.id },
        });

        return toDomain(row);
    },

    async deleteIfEmptyAndOpen(id: string): Promise<void> {
        await getDatabaseClient().procedureBatch.deleteMany({
            where: {
                id,
                status: ProcedureBatchStatus.Open,
                closingDocumentId: null,
                procedures: { none: {} },
            },
        });
    },

    async findById(id: string): Promise<ProcedureBatch | null> {
        return findProcedureBatchById(id);
    },

    // Takes the batch row's lock before reading it, so a decision that depends
    // on the state just read — closing, or replacing the closing document —
    // cannot have that state moved under it by a concurrent one. Only
    // meaningful inside a transaction, which is what holds the lock until the
    // commit.
    async findByIdForUpdate(id: string): Promise<ProcedureBatch | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "procedure_batch" WHERE "id" = ${id}::uuid FOR UPDATE
        `;

        return rows.length > 0 ? findProcedureBatchById(id) : null;
    },
};
