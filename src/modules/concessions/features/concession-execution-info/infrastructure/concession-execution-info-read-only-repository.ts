import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import {
    type PublicationFormAnswers,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared/domain";
import type { ConcessionStatus } from "../../concession/domain/concession-status";

export interface ConcessionExecutionInfoRecord {
    readonly id: string;
    readonly concessionId: string;
    readonly publicationFormId: string;
    readonly reportingYear: number;
    readonly publishedAt: Date | null;
}

export interface ConcessionExecutionInfoListRow {
    readonly id: string;
    readonly publicationFormId: string;
    readonly reportingYear: number;
    // The form's own status rather than the row's mirrored copy: the mirror is
    // written by a queued handler and trails a validation the officer just
    // ran, while the list is what they return to right after running it.
    readonly status: PublicationFormStatus;
    readonly createdAt: Date;
    readonly publishedAt: Date | null;
}

export interface ConcessionExecutionInfoNaming {
    readonly publicationFormId: string;
    readonly reportingYear: number;
    readonly concessionName: string;
}

export interface PublicConcessionExecutionInfoDocumentDownloadTarget {
    readonly concessionStatus: ConcessionStatus;
    readonly isAmendmentWorkingCopy: boolean;
    readonly concessionPublicationNumber: string | null;
    readonly exportedDocumentId: string | null;
}

export const concessionExecutionInfoReadOnlyRepository = {
    async findById(
        executionInfoId: string,
    ): Promise<ConcessionExecutionInfoRecord | null> {
        const row =
            await getDatabaseClient().concessionExecutionInfo.findUnique({
                where: { id: executionInfoId },
                select: {
                    id: true,
                    concessionId: true,
                    publicationFormId: true,
                    reportingYear: true,
                    publishedAt: true,
                },
            });

        return row ?? null;
    },

    // The answers a new report restates its standing facts from: the
    // concession's latest published report of an earlier year. Newest year
    // first, then the most recently published within it, so a correction filed
    // for the same year wins over the report it superseded. Drafts and
    // unpublished reports are never a source.
    async findLatestPublishedAnswersBeforeYear(
        concessionId: string,
        reportingYear: number,
    ): Promise<PublicationFormAnswers | null> {
        const row = await getDatabaseClient().concessionExecutionInfo.findFirst(
            {
                where: {
                    concessionId,
                    status: PublicationFormStatus.Published,
                    reportingYear: { lt: reportingYear },
                },
                orderBy: [{ reportingYear: "desc" }, { publishedAt: "desc" }],
                select: { publicationFormId: true },
            },
        );

        if (!row) {
            return null;
        }

        const form = await getDatabaseClient().publicationForm.findUnique({
            where: { id: row.publicationFormId },
            select: { answers: true },
        });

        return form
            ? (form.answers as unknown as PublicationFormAnswers)
            : null;
    },

    // Newest year first, then the most recently created within a year, so a
    // correction filed later for the same year lists above the report it
    // supersedes.
    async findListByConcessionId(
        concessionId: string,
    ): Promise<readonly ConcessionExecutionInfoListRow[]> {
        const rows = await getDatabaseClient().concessionExecutionInfo.findMany(
            {
                where: { concessionId },
                orderBy: [{ reportingYear: "desc" }, { createdAt: "desc" }],
                select: {
                    id: true,
                    publicationFormId: true,
                    reportingYear: true,
                    createdAt: true,
                    publishedAt: true,
                },
            },
        );

        if (rows.length === 0) {
            return [];
        }

        const forms = await getDatabaseClient().publicationForm.findMany({
            where: { id: { in: rows.map((row) => row.publicationFormId) } },
            select: { id: true, status: true },
        });
        const statusByFormId = new Map(
            forms.map((form) => [
                form.id,
                form.status as PublicationFormStatus,
            ]),
        );

        return rows.map((row) => ({
            ...row,
            status:
                statusByFormId.get(row.publicationFormId) ??
                PublicationFormStatus.Draft,
        }));
    },

    // What an anonymous caller needs to decide whether the report document may
    // be handed out: the report is published, the concession it belongs to is
    // itself public — a post-publication status, a minted Lot ID, and an
    // original rather than an amendment working copy, the same rule the public
    // detail page applies — and a document has been generated for it. Returns
    // null for a report that has not published, so an unpublished one looks
    // absent rather than forbidden.
    async findPublicDocumentDownloadTargetById(
        executionInfoId: string,
    ): Promise<PublicConcessionExecutionInfoDocumentDownloadTarget | null> {
        const row =
            await getDatabaseClient().concessionExecutionInfo.findUnique({
                where: { id: executionInfoId },
                select: {
                    status: true,
                    publishedAt: true,
                    publicationFormId: true,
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
            row?.status !== PublicationFormStatus.Published ||
            row.publishedAt === null
        ) {
            return null;
        }

        const form = await getDatabaseClient().publicationForm.findUnique({
            where: { id: row.publicationFormId },
            select: { exportedDocumentId: true },
        });

        return {
            concessionStatus: row.concession.status as ConcessionStatus,
            isAmendmentWorkingCopy:
                row.concession.amendmentOfConcessionId !== null,
            concessionPublicationNumber: row.concession.publicationNumber,
            exportedDocumentId: form?.exportedDocumentId ?? null,
        };
    },

    async findNamingByPublicationFormId(
        publicationFormId: string,
    ): Promise<ConcessionExecutionInfoNaming | null> {
        const row =
            await getDatabaseClient().concessionExecutionInfo.findUnique({
                where: { publicationFormId },
                select: namingSelect,
            });

        return row ? toNaming(row) : null;
    },

    // Narrows a set of publication form ids to the ones this feature owns, with
    // the year and concession their document is named by. The publication form
    // table belongs to the shared building block and carries no relation to
    // this row, so the work list is intersected here instead of joined.
    async findManyByPublicationFormIds(
        publicationFormIds: readonly string[],
    ): Promise<readonly ConcessionExecutionInfoNaming[]> {
        const rows = await getDatabaseClient().concessionExecutionInfo.findMany(
            {
                where: { publicationFormId: { in: [...publicationFormIds] } },
                select: namingSelect,
            },
        );

        return rows.map(toNaming);
    },
};

const namingSelect = {
    publicationFormId: true,
    reportingYear: true,
    concession: { select: { concessionName: true } },
} as const;

function toNaming(row: {
    readonly publicationFormId: string;
    readonly reportingYear: number;
    readonly concession: { readonly concessionName: string };
}): ConcessionExecutionInfoNaming {
    return {
        publicationFormId: row.publicationFormId,
        reportingYear: row.reportingYear,
        concessionName: row.concession.concessionName,
    };
}
