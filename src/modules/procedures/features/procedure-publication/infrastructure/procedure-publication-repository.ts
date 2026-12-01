import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ProcedurePublication } from "../domain/procedure-publication";
import { ProcedurePublicationKind } from "../domain/procedure-publication-kind";

async function refetchLocked(
    where: Prisma.ProcedurePublicationWhereUniqueInput,
): Promise<ProcedurePublication | null> {
    const row = await getDatabaseClient().procedurePublication.findUnique({
        where,
    });

    return row ? new ProcedurePublication(row) : null;
}

export const procedurePublicationRepository = {
    async create(link: ProcedurePublication): Promise<void> {
        await getDatabaseClient().procedurePublication.create({
            data: {
                id: link.id,
                procedureId: link.procedureId,
                publicationFormId: link.publicationFormId,
                formKey: link.formKey,
                kind: link.kind,
                status: link.status,
                correctsPublicationId: link.correctsPublicationId,
                noticeIdentifier: link.noticeIdentifier,
                publicationNumber: link.publicationNumber,
            } satisfies OmitAuditFields<Prisma.ProcedurePublicationUncheckedCreateInput> as Prisma.ProcedurePublicationUncheckedCreateInput,
        });
    },

    async findById(
        procedurePublicationId: string,
    ): Promise<ProcedurePublication | null> {
        const row = await getDatabaseClient().procedurePublication.findUnique({
            where: { id: procedurePublicationId },
        });

        return row ? new ProcedurePublication(row) : null;
    },

    // Takes the notice row's lock before reading it, so a caller whose decision
    // depends on the state it just read — the officer confirmations and
    // withdrawals, which both gate on the notice still awaiting an answer —
    // cannot have that state moved under it by a concurrent one. Only meaningful
    // inside a transaction, which is what holds the lock until the commit.
    async findByIdForUpdate(
        procedurePublicationId: string,
    ): Promise<ProcedurePublication | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "procedure_publication"
            WHERE "id" = ${procedurePublicationId}::uuid FOR UPDATE
        `;

        return rows.length === 0
            ? null
            : refetchLocked({ id: procedurePublicationId });
    },

    async findByPublicationFormId(
        publicationFormId: string,
    ): Promise<ProcedurePublication | null> {
        const row = await getDatabaseClient().procedurePublication.findUnique({
            where: { publicationFormId },
        });

        return row ? new ProcedurePublication(row) : null;
    },

    // Takes the notice row's lock before reading it, so two overlapping
    // deliveries of the same Published event cannot both read a null
    // `publicationNumber` and both mint a value: the second waits for the
    // first to commit and then sees the number it minted. Only meaningful
    // inside a transaction, which is what holds the lock until the commit.
    async findByPublicationFormIdForUpdate(
        publicationFormId: string,
    ): Promise<ProcedurePublication | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "procedure_publication"
            WHERE "publicationFormId" = ${publicationFormId}::uuid FOR UPDATE
        `;

        return rows.length === 0 ? null : refetchLocked({ publicationFormId });
    },

    async findByProcedureId(
        procedureId: string,
    ): Promise<ProcedurePublication | null> {
        const row = await getDatabaseClient().procedurePublication.findFirst({
            where: { procedureId },
        });

        return row ? new ProcedurePublication(row) : null;
    },

    async findCorrigendumByProcedureId(
        procedureId: string,
    ): Promise<ProcedurePublication | null> {
        const row = await getDatabaseClient().procedurePublication.findFirst({
            where: {
                procedureId,
                kind: ProcedurePublicationKind.Corrigendum,
            },
            orderBy: { createdAt: "desc" },
        });

        return row ? new ProcedurePublication(row) : null;
    },

    async update(link: ProcedurePublication): Promise<void> {
        await getDatabaseClient().procedurePublication.update({
            data: {
                status: link.status,
                publishedAt: link.publishedAt,
            } satisfies Prisma.ProcedurePublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    async stampPublishedIdentity(link: ProcedurePublication): Promise<void> {
        await getDatabaseClient().procedurePublication.update({
            data: {
                noticeIdentifier: link.noticeIdentifier,
                publicationNumber: link.publicationNumber,
            } satisfies Prisma.ProcedurePublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    async stampStateGazetteIssue(link: ProcedurePublication): Promise<void> {
        await getDatabaseClient().procedurePublication.update({
            data: {
                stateGazetteIssueNumber: link.stateGazetteIssueNumber,
                stateGazetteIssueDate: link.stateGazetteIssueDate,
            } satisfies Prisma.ProcedurePublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    async stampStateGazetteIssueDeferral(
        link: ProcedurePublication,
    ): Promise<void> {
        await getDatabaseClient().procedurePublication.update({
            data: {
                stateGazetteIssueDeferredAt: link.stateGazetteIssueDeferredAt,
            } satisfies Prisma.ProcedurePublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    // Claims the column only while it is still empty, so of two writers racing
    // to attach a rendered document exactly one wins and the other learns it
    // lost and discards its upload.
    async attachCorrigendumNoticeDocumentIfUnset(
        link: ProcedurePublication,
    ): Promise<boolean> {
        const { count } =
            await getDatabaseClient().procedurePublication.updateMany({
                data: {
                    corrigendumNoticeDocumentId:
                        link.corrigendumNoticeDocumentId,
                } satisfies Prisma.ProcedurePublicationUncheckedUpdateManyInput,
                where: { id: link.id, corrigendumNoticeDocumentId: null },
            });

        return count === 1;
    },

    async stampAmendmentDecision(link: ProcedurePublication): Promise<void> {
        await getDatabaseClient().procedurePublication.update({
            data: {
                amendmentDecisionId: link.amendmentDecisionId,
            } satisfies Prisma.ProcedurePublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    // Re-points a publication onto another procedure — the corrigendum move that
    // apply-back performs, so a published corrigendum joins the original's
    // permanent history. A move, not a copy; the backing form rides along via
    // publicationFormId.
    async reassignToProcedure(id: string, procedureId: string): Promise<void> {
        await getDatabaseClient().procedurePublication.update({
            data: {
                procedureId,
            } satisfies Prisma.ProcedurePublicationUncheckedUpdateInput,
            where: { id },
        });
    },

    async delete(id: string): Promise<void> {
        await getDatabaseClient().procedurePublication.delete({
            where: { id },
        });
    },
};
