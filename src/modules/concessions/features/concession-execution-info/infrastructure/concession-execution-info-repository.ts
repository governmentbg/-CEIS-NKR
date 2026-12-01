import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ConcessionExecutionInfo } from "../domain/concession-execution-info";
import type { ConcessionExecutionInfoStatus } from "../domain/concession-execution-info-status";

type ConcessionExecutionInfoRow = Prisma.ConcessionExecutionInfoGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: ConcessionExecutionInfoRow): ConcessionExecutionInfo {
    return new ConcessionExecutionInfo({
        ...row,
        status: row.status as ConcessionExecutionInfoStatus,
    });
}

export const concessionExecutionInfoRepository = {
    async create(executionInfo: ConcessionExecutionInfo): Promise<void> {
        await getDatabaseClient().concessionExecutionInfo.create({
            data: {
                id: executionInfo.id,
                concessionId: executionInfo.concessionId,
                publicationFormId: executionInfo.publicationFormId,
                formKey: executionInfo.formKey,
                reportingYear: executionInfo.reportingYear,
                status: executionInfo.status,
                publishedAt: executionInfo.publishedAt,
            } satisfies OmitAuditFields<Prisma.ConcessionExecutionInfoUncheckedCreateInput> as Prisma.ConcessionExecutionInfoUncheckedCreateInput,
        });
    },

    // Only the mirrored status and its date ever change after creation; the
    // year and the form reference are immutable.
    async save(executionInfo: ConcessionExecutionInfo): Promise<void> {
        await getDatabaseClient().concessionExecutionInfo.update({
            data: {
                status: executionInfo.status,
                publishedAt: executionInfo.publishedAt,
            } satisfies Prisma.ConcessionExecutionInfoUncheckedUpdateInput,
            where: { id: executionInfo.id },
        });
    },

    async findById(
        executionInfoId: string,
    ): Promise<ConcessionExecutionInfo | null> {
        const row =
            await getDatabaseClient().concessionExecutionInfo.findUnique({
                where: { id: executionInfoId },
            });

        return row ? toDomain(row) : null;
    },

    // Takes the row's lock before reading it, so a concurrent delete or mirror
    // sync of the same report waits for the transaction that holds it; the
    // form's status itself is guarded by the form's own lock, taken first.
    // Only meaningful inside a transaction, which is what holds the lock until
    // the commit.
    async findByIdForUpdate(
        executionInfoId: string,
    ): Promise<ConcessionExecutionInfo | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "concession_execution_info"
            WHERE "id" = ${executionInfoId}::uuid FOR UPDATE
        `;

        return rows.length === 0 ? null : this.findById(executionInfoId);
    },

    async findByPublicationFormId(
        publicationFormId: string,
    ): Promise<ConcessionExecutionInfo | null> {
        const row =
            await getDatabaseClient().concessionExecutionInfo.findUnique({
                where: { publicationFormId },
            });

        return row ? toDomain(row) : null;
    },

    // As `findByIdForUpdate`, found by the form the report owns.
    async findByPublicationFormIdForUpdate(
        publicationFormId: string,
    ): Promise<ConcessionExecutionInfo | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "concession_execution_info"
            WHERE "publicationFormId" = ${publicationFormId}::uuid FOR UPDATE
        `;

        return rows.length === 0 ? null : this.findById(rows[0].id);
    },

    async deleteById(executionInfoId: string): Promise<void> {
        await getDatabaseClient().concessionExecutionInfo.delete({
            where: { id: executionInfoId },
        });
    },
};
