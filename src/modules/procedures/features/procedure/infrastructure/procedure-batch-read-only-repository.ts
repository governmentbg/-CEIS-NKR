import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedureBatchStatus } from "../domain/procedure-batch-status";
import {
    endedProcedureStatuses,
    ProcedureStatus,
} from "../domain/procedure-status";
import type {
    ProcedureBatchClosingReminderRow,
    ProcedureBatchPublicDownloadTarget,
    ProcedureBatchViewRow,
} from "./models/procedure-read-models";
import {
    batchTimelineProceduresArgs,
    toBatchTimelineRow,
} from "./procedure-batch-timeline-query";

// A soft-deleted repeat draft keeps its batchId until the sweep purges it, but
// it has already left the file: it must neither hold the file open nor count as
// its latest procedure.
const notDeletedProcedure = {
    status: { not: ProcedureStatus.Deleted },
} satisfies Prisma.ProcedureWhereInput;

export const procedureBatchReadOnlyRepository = {
    // The registry file a procedure belongs to, together with every procedure
    // in it that has not been deleted, oldest first so the original comes
    // before its repeats.
    async findViewByProcedureId(
        procedureId: string,
    ): Promise<ProcedureBatchViewRow | null> {
        const procedure = await getDatabaseClient().procedure.findUnique({
            where: { id: procedureId },
            select: {
                batch: {
                    select: {
                        id: true,
                        publicationNumber: true,
                        concedentOrganizationId: true,
                        status: true,
                        closingDocumentId: true,
                        closedOn: true,
                        procedures: {
                            ...batchTimelineProceduresArgs,
                            select: {
                                ...batchTimelineProceduresArgs.select,
                                concessionName: true,
                            },
                        },
                    },
                },
            },
        });

        const batch = procedure?.batch;
        if (!batch) {
            return null;
        }

        return {
            id: batch.id,
            publicationNumber: batch.publicationNumber,
            concedentOrganizationId: batch.concedentOrganizationId,
            status: batch.status as ProcedureBatchStatus,
            closingDocumentId: batch.closingDocumentId,
            closedOn: batch.closedOn,
            procedures: batch.procedures.map((row) => ({
                ...toBatchTimelineRow(row),
                concessionName: row.concessionName,
            })),
        };
    },

    async isOpenByProcedureId(procedureId: string): Promise<boolean> {
        const openBatchCount = await getDatabaseClient().procedureBatch.count({
            where: {
                status: ProcedureBatchStatus.Open,
                procedures: { some: { id: procedureId } },
            },
        });

        return openBatchCount > 0;
    },

    // The statuses the closing gate is decided on. Read under the batch row
    // lock by the close use case; nothing can add a live procedure to a batch
    // whose procedures have all ended, so the lock on the batch alone is enough.
    async findProcedureStatuses(
        batchId: string,
    ): Promise<readonly ProcedureStatus[]> {
        const procedures = await getDatabaseClient().procedure.findMany({
            where: { batchId, ...notDeletedProcedure },
            select: { status: true },
        });

        return procedures.map((row) => row.status as ProcedureStatus);
    },

    async findDueForClosingReminder(
        reminderDueCutoff: Date,
    ): Promise<readonly ProcedureBatchClosingReminderRow[]> {
        const batches = await getDatabaseClient().procedureBatch.findMany({
            where: {
                status: ProcedureBatchStatus.Open,
                procedures: {
                    some: notDeletedProcedure,
                    every: {
                        status: {
                            in: [
                                ...endedProcedureStatuses,
                                ProcedureStatus.Deleted,
                            ],
                        },
                    },
                },
                OR: [
                    { closingReminderSentAt: null },
                    { closingReminderSentAt: { lte: reminderDueCutoff } },
                ],
            },
            select: {
                id: true,
                publicationNumber: true,
                concedentOrganizationId: true,
                procedures: {
                    where: notDeletedProcedure,
                    select: { id: true, concessionName: true },
                    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                    take: 1,
                },
            },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });

        return batches.flatMap((batch) =>
            batch.procedures.map((latestProcedure) => ({
                id: batch.id,
                publicationNumber: batch.publicationNumber,
                concedentOrganizationId: batch.concedentOrganizationId,
                latestProcedureId: latestProcedure.id,
                concessionName: latestProcedure.concessionName,
            })),
        );
    },

    // The file's official Lot ID, which every procedure in it runs under.
    async findPublicationNumberById(batchId: string): Promise<string | null> {
        const batch = await getDatabaseClient().procedureBatch.findUnique({
            where: { id: batchId },
            select: { publicationNumber: true },
        });

        return batch?.publicationNumber ?? null;
    },

    // What the anonymous download of the closing document is decided on.
    async findPublicDownloadTargetById(
        batchId: string,
    ): Promise<ProcedureBatchPublicDownloadTarget | null> {
        const batch = await getDatabaseClient().procedureBatch.findUnique({
            where: { id: batchId },
            select: { status: true, closingDocumentId: true },
        });

        if (!batch) {
            return null;
        }

        return {
            status: batch.status as ProcedureBatchStatus,
            closingDocumentId: batch.closingDocumentId,
        };
    },

    // Every procedure of the batch, for revalidating each workspace after a
    // change to the file they share.
    async findProcedureIds(batchId: string): Promise<readonly string[]> {
        const procedures = await getDatabaseClient().procedure.findMany({
            where: { batchId },
            select: { id: true },
        });

        return procedures.map((row) => row.id);
    },
};
