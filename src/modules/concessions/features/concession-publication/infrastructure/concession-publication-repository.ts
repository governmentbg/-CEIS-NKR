import "server-only";

import type { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ConcessionPublication } from "../domain/concession-publication";
import type { ConcessionPublicationFormKey } from "../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../domain/concession-publication-kind";
import type { ConcessionPublicationStatus } from "../domain/concession-publication-status";

type ConcessionPublicationRow = Prisma.ConcessionPublicationGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: ConcessionPublicationRow): ConcessionPublication {
    return new ConcessionPublication({
        ...row,
        formKey: row.formKey as ConcessionPublicationFormKey,
        kind: row.kind as ConcessionPublicationKind,
        status: row.status as ConcessionPublicationStatus,
        modificationGround:
            row.modificationGround as ConcessionModificationGround | null,
    });
}

async function refetchLocked(
    where: Prisma.ConcessionPublicationWhereUniqueInput,
): Promise<ConcessionPublication | null> {
    const row = await getDatabaseClient().concessionPublication.findUnique({
        where,
    });

    return row ? toDomain(row) : null;
}

export const concessionPublicationRepository = {
    async create(link: ConcessionPublication): Promise<void> {
        await getDatabaseClient().concessionPublication.create({
            data: {
                id: link.id,
                concessionId: link.concessionId,
                publicationFormId: link.publicationFormId,
                formKey: link.formKey,
                kind: link.kind,
                status: link.status,
                correctsPublicationId: link.correctsPublicationId,
                noticeIdentifier: link.noticeIdentifier,
                publicationNumber: link.publicationNumber,
                modificationGround: link.modificationGround,
            } satisfies OmitAuditFields<Prisma.ConcessionPublicationUncheckedCreateInput> as Prisma.ConcessionPublicationUncheckedCreateInput,
        });
    },

    async findById(
        concessionPublicationId: string,
    ): Promise<ConcessionPublication | null> {
        const row = await getDatabaseClient().concessionPublication.findUnique({
            where: { id: concessionPublicationId },
        });

        return row ? toDomain(row) : null;
    },

    // Takes the notice row's lock before reading it, so a caller whose decision
    // depends on the state it just read — the officer confirmations and
    // withdrawals, which both gate on the notice still awaiting an answer —
    // cannot have that state moved under it by a concurrent one. Only meaningful
    // inside a transaction, which is what holds the lock until the commit.
    async findByIdForUpdate(
        concessionPublicationId: string,
    ): Promise<ConcessionPublication | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "concession_publication"
            WHERE "id" = ${concessionPublicationId}::uuid FOR UPDATE
        `;

        return rows.length === 0
            ? null
            : refetchLocked({ id: concessionPublicationId });
    },

    async findByPublicationFormId(
        publicationFormId: string,
    ): Promise<ConcessionPublication | null> {
        const row = await getDatabaseClient().concessionPublication.findUnique({
            where: { publicationFormId },
        });

        return row ? toDomain(row) : null;
    },

    // Takes the notice row's lock before reading it, so two overlapping
    // deliveries of the same Published event cannot both read a null
    // `publicationNumber` and both mint a value: the second waits for the
    // first to commit and then sees the number it minted. Only meaningful
    // inside a transaction, which is what holds the lock until the commit.
    async findByPublicationFormIdForUpdate(
        publicationFormId: string,
    ): Promise<ConcessionPublication | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "concession_publication"
            WHERE "publicationFormId" = ${publicationFormId}::uuid FOR UPDATE
        `;

        return rows.length === 0 ? null : refetchLocked({ publicationFormId });
    },

    // Locks every row of a concession in one fixed order, so the handlers of a
    // publication set's forms serialize instead of each deciding on a sibling
    // status the other has not committed yet. Only meaningful inside a
    // transaction, which is what holds the lock until the commit.
    async lockAllByConcessionId(concessionId: string): Promise<void> {
        await getDatabaseClient().$queryRaw`
            SELECT "id" FROM "concession_publication"
            WHERE "concessionId" = ${concessionId}::uuid
            ORDER BY "id" FOR UPDATE
        `;
    },

    async findByConcessionId(
        concessionId: string,
    ): Promise<ConcessionPublication | null> {
        const row = await getDatabaseClient().concessionPublication.findFirst({
            where: { concessionId },
        });

        return row ? toDomain(row) : null;
    },

    async findAllByConcessionId(
        concessionId: string,
    ): Promise<ConcessionPublication[]> {
        const rows = await getDatabaseClient().concessionPublication.findMany({
            where: { concessionId },
            orderBy: { createdAt: "asc" },
        });

        return rows.map(toDomain);
    },

    // Every amendment notice an amendment owns, oldest first: one form, or a
    // Формуляр corrigendum and a TED notice under Приложение № 4 above the
    // threshold.
    async findAmendmentNoticesByConcessionId(
        concessionId: string,
    ): Promise<ConcessionPublication[]> {
        const rows = await getDatabaseClient().concessionPublication.findMany({
            where: {
                concessionId,
                kind: ConcessionPublicationKind.AmendmentNotice,
            },
            orderBy: { createdAt: "asc" },
        });

        return rows.map(toDomain);
    },

    // Re-points a publication onto another concession — the move apply-back
    // performs so the published amendment notice, with its stamped identity and
    // its form data, joins the original's permanent history. A move, not a copy.
    // Its kind and correctsPublicationId are left intact: the notice it follows
    // already belongs to the original.
    async reassign(id: string, concessionId: string): Promise<void> {
        await getDatabaseClient().concessionPublication.update({
            data: {
                concessionId,
            } satisfies Prisma.ConcessionPublicationUncheckedUpdateInput,
            where: { id },
        });
    },

    // Deletes a publication link. Used on discard, once its publication form is
    // gone; the amendment row it FK-restricts is deleted after it.
    async deleteById(id: string): Promise<void> {
        await getDatabaseClient().concessionPublication.delete({
            where: { id },
        });
    },

    async update(link: ConcessionPublication): Promise<void> {
        await getDatabaseClient().concessionPublication.update({
            data: {
                status: link.status,
                publishedAt: link.publishedAt,
            } satisfies Prisma.ConcessionPublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    async stampPublishedIdentity(link: ConcessionPublication): Promise<void> {
        await getDatabaseClient().concessionPublication.update({
            data: {
                noticeIdentifier: link.noticeIdentifier,
                publicationNumber: link.publicationNumber,
            } satisfies Prisma.ConcessionPublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    async stampStateGazetteIssue(link: ConcessionPublication): Promise<void> {
        await getDatabaseClient().concessionPublication.update({
            data: {
                stateGazetteIssueNumber: link.stateGazetteIssueNumber,
                stateGazetteIssueDate: link.stateGazetteIssueDate,
            } satisfies Prisma.ConcessionPublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },

    async stampStateGazetteIssueDeferral(
        link: ConcessionPublication,
    ): Promise<void> {
        await getDatabaseClient().concessionPublication.update({
            data: {
                stateGazetteIssueDeferredAt: link.stateGazetteIssueDeferredAt,
            } satisfies Prisma.ConcessionPublicationUncheckedUpdateInput,
            where: { id: link.id },
        });
    },
};
