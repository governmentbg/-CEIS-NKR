import "server-only";

import type { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
// Imported past the feature barrel: the barrel reaches back into this feature,
// so routing a type through it would close a cycle between the two.
import type { ConcessionStatus } from "../../concession/domain/concession-status";
import { ConcessionPublicationKind } from "../domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../domain/concession-publication-status";

export interface ConcessionPublicationRecord {
    readonly id: string;
    readonly concessionId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly publicationNumber: string | null;
}

export interface ConcessionAwardNoticeRow {
    readonly id: string;
    readonly formKey: string;
    readonly status: ConcessionPublicationStatus;
    /**
     * Set the moment the officer confirms, in the same transaction that
     * publishes the notice. Opening the concession is a queued event, so this
     * is what separates "still waiting for the officer" from "confirmed, and
     * the worker has yet to catch up".
     */
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDeferredAt: Date | null;
}

export interface ConcessionAmendmentNoticeRow {
    readonly id: string;
    readonly concessionId: string;
    readonly publicationFormId: string;
    /**
     * Which publisher holds the notice once it leaves the operator's hands.
     * The concession alone cannot say: under ЗК above the threshold the
     * amendment's ground routes to either TED's contract-modification notice
     * or the national amendment form.
     */
    readonly formKey: string;
    readonly status: ConcessionPublicationStatus;
    /**
     * Set the moment the officer confirms a ЗК amendment's national notice, in
     * the same transaction that publishes it. Apply-back is a queued event, so
     * this separates "still waiting for the officer" from "confirmed, and the
     * worker has yet to catch up".
     */
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDeferredAt: Date | null;
}

export interface ConcessionPublicationListRow {
    readonly id: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly kind: ConcessionPublicationKind;
    readonly status: ConcessionPublicationStatus;
    readonly correctsPublicationId: string | null;
    readonly publicationNumber: string | null;
    readonly publishedAt: Date | null;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
    // The ground that routed an amendment notice's set, stored on every row of
    // it; null wherever the routing asked none.
    readonly modificationGround: ConcessionModificationGround | null;
}

interface ConcessionDeferredStateGazetteIssueRow {
    readonly id: string;
    readonly kind: ConcessionPublicationKind;
    readonly publicationNumber: string | null;
    readonly stateGazetteIssueDeferredAt: Date;
}

export interface PublicationFormNaming {
    readonly publicationFormId: string;
    readonly formKey: string;
}

export interface PublicConcessionPublicationDocumentDownloadTarget {
    readonly formKey: string;
    readonly concessionStatus: ConcessionStatus;
    readonly isAmendmentWorkingCopy: boolean;
    readonly concessionPublicationNumber: string | null;
    readonly exportedDocumentId: string | null;
}

export interface PublishedConcessionPublicationLink {
    readonly id: string;
    readonly kind: ConcessionPublicationKind;
    readonly formKey: string;
    readonly publicationFormId: string;
    readonly noticeIdentifier: string | null;
    readonly publicationNumber: string | null;
}

interface PublishedConcessionPublicationHistoryRow {
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly publishedAt: Date | null;
}

export const concessionPublicationReadOnlyRepository = {
    // What an anonymous caller needs to decide whether the notice document may
    // be handed out: the notice is published, the concession it belongs to is
    // itself public — a post-publication status, a minted Lot ID, and an
    // original rather than an amendment working copy, the same rule the public
    // detail page applies — and a document has been generated for it. Returns
    // null for a notice that has not published, so an unpublished one looks
    // absent rather than forbidden.
    async findPublicDocumentDownloadTargetById(
        concessionPublicationId: string,
    ): Promise<PublicConcessionPublicationDocumentDownloadTarget | null> {
        const row = await getDatabaseClient().concessionPublication.findUnique({
            where: { id: concessionPublicationId },
            select: {
                status: true,
                publishedAt: true,
                publicationFormId: true,
                formKey: true,
                concession: {
                    select: {
                        status: true,
                        amendmentOfConcessionId: true,
                        publicationNumber: true,
                    },
                },
            },
        });

        if (
            row?.status !== ConcessionPublicationStatus.Published ||
            row.publishedAt === null
        ) {
            return null;
        }

        const form = await getDatabaseClient().publicationForm.findUnique({
            where: { id: row.publicationFormId },
            select: { exportedDocumentId: true },
        });

        return {
            formKey: row.formKey,
            concessionStatus: row.concession.status as ConcessionStatus,
            isAmendmentWorkingCopy:
                row.concession.amendmentOfConcessionId !== null,
            concessionPublicationNumber: row.concession.publicationNumber,
            exportedDocumentId: form?.exportedDocumentId ?? null,
        };
    },

    // The concession's publications oldest-first: the award notice, then every
    // amendment notice an applied amendment left behind. The ordering is what
    // keeps a later kind appended rather than interleaved.
    async findAllByConcessionId(
        concessionId: string,
    ): Promise<ConcessionPublicationListRow[]> {
        const rows = await getDatabaseClient().concessionPublication.findMany({
            where: { concessionId },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                publicationFormId: true,
                formKey: true,
                kind: true,
                status: true,
                correctsPublicationId: true,
                publicationNumber: true,
                publishedAt: true,
                stateGazetteIssueNumber: true,
                stateGazetteIssueDate: true,
                modificationGround: true,
            },
        });

        return rows.map((row) => ({
            ...row,
            modificationGround:
                row.modificationGround as ConcessionModificationGround | null,
        }));
    },

    // The concession's most recent published publication — the notice a new
    // amendment notice follows. Ordered by the moment each notice went public
    // rather than by row creation, since a notice drafted earlier can be
    // published later; rows with no stamp fall back behind the stamped ones.
    // Narrowed to the given form keys when a caller asks for the latest notice
    // of one publisher rather than the latest of all.
    async findLatestPublishedPublication(
        concessionId: string,
        formKeys?: readonly string[],
    ): Promise<PublishedConcessionPublicationLink | null> {
        const row = await getDatabaseClient().concessionPublication.findFirst({
            where: {
                concessionId,
                status: ConcessionPublicationStatus.Published,
                ...(formKeys ? { formKey: { in: [...formKeys] } } : {}),
            },
            orderBy: [
                { publishedAt: { sort: "desc", nulls: "last" } },
                { createdAt: "desc" },
            ],
            select: {
                id: true,
                kind: true,
                formKey: true,
                publicationFormId: true,
                noticeIdentifier: true,
                publicationNumber: true,
            },
        });

        return row ?? null;
    },

    // Every published publication of the given form keys, newest first by the
    // same ordering as the latest one above.
    async findPublishedPublications(
        concessionId: string,
        formKeys: readonly string[],
    ): Promise<PublishedConcessionPublicationHistoryRow[]> {
        return getDatabaseClient().concessionPublication.findMany({
            where: {
                concessionId,
                status: ConcessionPublicationStatus.Published,
                formKey: { in: [...formKeys] },
            },
            orderBy: [
                { publishedAt: { sort: "desc", nulls: "last" } },
                { createdAt: "desc" },
            ],
            select: {
                publicationFormId: true,
                formKey: true,
                publishedAt: true,
            },
        });
    },

    // The concession's award notice with the form key that decides who confirms
    // its publication. Keyed on the concession and the kind, and on no status:
    // the form key is stamped when the link is created and is immutable, while
    // every status in this flow is written by a queued handler and lags the
    // change it reports. A caller that already knows a publication is in flight
    // — the concession's own status says so synchronously — needs only to know
    // who has to act next, and that never changes after creation.
    //
    // Oldest first, so a later kind sharing the filter could never displace the
    // award notice this returns.
    async findAwardNoticeByConcessionId(
        concessionId: string,
    ): Promise<ConcessionAwardNoticeRow | null> {
        const row = await getDatabaseClient().concessionPublication.findFirst({
            where: {
                concessionId,
                kind: ConcessionPublicationKind.AwardNotice,
            },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                formKey: true,
                status: true,
                stateGazetteIssueNumber: true,
                stateGazetteIssueDeferredAt: true,
            },
        });

        return row ?? null;
    },

    // The one amendment notice an amendment owns while it is being authored.
    // Oldest first, so the answer stays stable even though nothing bounds the
    // kind per concession — an original accumulates one per applied amendment.
    async findAmendmentNoticeByConcessionId(
        concessionId: string,
    ): Promise<ConcessionAmendmentNoticeRow | null> {
        const row = await getDatabaseClient().concessionPublication.findFirst({
            where: {
                concessionId,
                kind: ConcessionPublicationKind.AmendmentNotice,
            },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                concessionId: true,
                publicationFormId: true,
                formKey: true,
                status: true,
                stateGazetteIssueNumber: true,
                stateGazetteIssueDeferredAt: true,
            },
        });

        return row ?? null;
    },

    // Apply-back moves an amendment's notice onto the original, so the original
    // holds every issue still owed.
    async findDeferredStateGazetteIssuesByConcessionId(
        concessionId: string,
    ): Promise<ConcessionDeferredStateGazetteIssueRow[]> {
        const rows = await getDatabaseClient().concessionPublication.findMany({
            where: {
                concessionId,
                stateGazetteIssueNumber: null,
                stateGazetteIssueDeferredAt: { not: null },
            },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                kind: true,
                publicationNumber: true,
                stateGazetteIssueDeferredAt: true,
            },
        });

        return rows.flatMap(({ stateGazetteIssueDeferredAt, ...row }) =>
            stateGazetteIssueDeferredAt === null
                ? []
                : [{ ...row, stateGazetteIssueDeferredAt }],
        );
    },

    // How many amendment notices this concession has already published, which is
    // what makes an amendment the first or a subsequent one. Counted on the
    // original rather than on the amendment: apply-back moves each published
    // amendment notice onto the original, so that is where the history is.
    async countPublishedAmendmentNotices(
        concessionId: string,
    ): Promise<number> {
        return getDatabaseClient().concessionPublication.count({
            where: {
                concessionId,
                kind: ConcessionPublicationKind.AmendmentNotice,
                status: ConcessionPublicationStatus.Published,
            },
        });
    },

    // Only drafts follow later concedent-profile edits, so only drafts are
    // worth handing to the sync; a form past Draft keeps the answers it was
    // validated with.
    async findPublicationFormIdsByConcedentOrganizationId(
        concedentOrganizationId: string,
    ): Promise<string[]> {
        const rows = await getDatabaseClient().concessionPublication.findMany({
            where: {
                status: ConcessionPublicationStatus.Draft,
                concession: { concedentOrganizationId },
            },
            select: { publicationFormId: true },
        });

        return rows.map((row) => row.publicationFormId);
    },

    async findById(
        concessionPublicationId: string,
    ): Promise<ConcessionPublicationRecord | null> {
        const row = await getDatabaseClient().concessionPublication.findUnique({
            where: { id: concessionPublicationId },
            select: {
                id: true,
                concessionId: true,
                publicationFormId: true,
                formKey: true,
                publicationNumber: true,
            },
        });

        return row ?? null;
    },

    // Narrows a set of publication form ids to the ones this module owns, with
    // what naming their notice needs. The publication form table belongs to the
    // shared building block and carries no relation to this link row, so the
    // work list is intersected here instead of joined.
    async findManyByPublicationFormIds(
        publicationFormIds: readonly string[],
    ): Promise<PublicationFormNaming[]> {
        return getDatabaseClient().concessionPublication.findMany({
            where: { publicationFormId: { in: [...publicationFormIds] } },
            select: { publicationFormId: true, formKey: true },
        });
    },
};
