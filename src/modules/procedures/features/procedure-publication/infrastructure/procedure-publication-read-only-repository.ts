import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
// Imported past the feature barrel: the barrel reaches back into this feature,
// so routing a type through it would close a cycle between the two.
import type { ProcedureStatus } from "../../procedure/domain/procedure-status";
import { ProcedurePublicationKind } from "../domain/procedure-publication-kind";
import type { ProcedurePublicationStatus } from "../domain/procedure-publication-status";

export interface ProcedurePublicationLink {
    readonly id: string;
    readonly publicationFormId: string;
    readonly publicationNumber: string | null;
    readonly concedentOrganizationId: string;
}

export interface ProcedurePublicationRecord {
    readonly id: string;
    readonly procedureId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
    readonly publicationNumber: string | null;
}

export interface ProcedurePublicationListRow {
    readonly id: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
    readonly status: ProcedurePublicationStatus;
    // The publication this row corrects, and the moment this row went public:
    // together they let the list state which publication a corrigendum changes.
    readonly correctsPublicationId: string | null;
    readonly publicationNumber: string | null;
    readonly publishedAt: Date | null;
    // The Държавен вестник issue the officer confirmed for a below-threshold
    // notice; null on every other row.
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
    readonly corrigendumNoticeDocumentId: string | null;
}

export interface ProcedureNoticeGazetteState {
    readonly id: string;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
    readonly status: ProcedurePublicationStatus;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
    readonly stateGazetteIssueDeferredAt: Date | null;
}

interface ProcedureDeferredStateGazetteIssueRow {
    readonly id: string;
    readonly kind: ProcedurePublicationKind;
    readonly publicationNumber: string | null;
    readonly stateGazetteIssueDeferredAt: Date;
}

export interface PublicationFormNaming {
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
}

export interface CorrigendumNoticeReference {
    readonly publicationFormId: string;
    readonly lotId: string | null;
    readonly noticeStateGazetteIssueNumber: string | null;
    readonly noticeStateGazetteIssueDate: Date | null;
}

export interface PublishedPublicationLink {
    readonly id: string;
    readonly kind: ProcedurePublicationKind;
    readonly formKey: string;
    readonly publicationFormId: string;
    readonly noticeIdentifier: string | null;
    readonly publicationNumber: string | null;
}

export interface PublishedPublicationRecord {
    readonly id: string;
    readonly kind: ProcedurePublicationKind;
    readonly formKey: string;
    readonly noticeIdentifier: string | null;
    readonly publicationNumber: string | null;
    readonly publishedAt: Date;
    readonly stateGazetteIssueNumber: string | null;
    readonly stateGazetteIssueDate: Date | null;
}

export interface PublicPublicationDocumentDownloadTarget {
    readonly procedureStatus: ProcedureStatus;
    /** An amendment working copy is unpublished, so its notices stay private. */
    readonly isAmendmentWorkingCopy: boolean;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
    /** Null until the notice document has been generated and stored. */
    readonly exportedDocumentId: string | null;
    readonly corrigendumNoticeDocumentId: string | null;
}

export interface CorrigendumNoticeSource {
    readonly id: string;
    readonly procedureId: string;
    readonly publicationFormId: string;
    readonly formKey: string;
    readonly kind: ProcedurePublicationKind;
    readonly correctsPublicationId: string | null;
    readonly publishedAt: Date | null;
    readonly amendmentDecisionId: string | null;
    readonly corrigendumNoticeDocumentId: string | null;
}

export interface CorrigendumDecisionDocumentation {
    readonly hasDocumentationChanges: boolean | null;
    readonly documentationChanges: readonly {
        readonly documentSectionReference: string;
        readonly oldText: string;
        readonly newText: string;
    }[];
}

const corrigendumDecisionDocumentationSelect = {
    hasDocumentationChanges: true,
    documentationChanges: true,
} as const;

export const procedurePublicationReadOnlyRepository = {
    // The stored notice document of one published publication, with the state its
    // procedure is in. Read from the link row so the join reaches
    // `publication_form` by its unique id: `exportedDocumentId` carries no index
    // of its own.
    async findPublicDocumentDownloadTargetById(
        procedurePublicationId: string,
    ): Promise<PublicPublicationDocumentDownloadTarget | null> {
        const row = await getDatabaseClient().procedurePublication.findUnique({
            where: { id: procedurePublicationId },
            select: {
                status: true,
                publishedAt: true,
                publicationFormId: true,
                formKey: true,
                kind: true,
                corrigendumNoticeDocumentId: true,
                procedure: {
                    select: { status: true, amendmentOfProcedureId: true },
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
            procedureStatus: row.procedure.status as ProcedureStatus,
            isAmendmentWorkingCopy:
                row.procedure.amendmentOfProcedureId !== null,
            formKey: row.formKey,
            kind: row.kind,
            exportedDocumentId: form?.exportedDocumentId ?? null,
            corrigendumNoticeDocumentId: row.corrigendumNoticeDocumentId,
        };
    },

    async findCorrigendumNoticeSourceById(
        procedurePublicationId: string,
    ): Promise<CorrigendumNoticeSource | null> {
        const row = await getDatabaseClient().procedurePublication.findUnique({
            where: { id: procedurePublicationId },
            select: {
                id: true,
                procedureId: true,
                publicationFormId: true,
                formKey: true,
                kind: true,
                correctsPublicationId: true,
                publishedAt: true,
                amendmentDecisionId: true,
                corrigendumNoticeDocumentId: true,
            },
        });

        return row ?? null;
    },

    // The sweep's work list for the below-threshold correction notice: only rows
    // it can render. Forms migrated from the legacy register get their documents
    // from the migration (ADR migration-0010), and a corrigendum already on its original with no decision linked would
    // lose its Раздел V. Both are excluded here rather than by the caller, so a
    // backlog of them never fills the bounded pages ahead of renderable rows.
    async findPublishedCorrigendaMissingCorrigendumNotice(
        formKey: string,
        limit: number,
        afterProcedurePublicationId?: string,
    ): Promise<string[]> {
        return findCorrigendaMissingCorrigendumNotice(
            formKey,
            true,
            limit,
            afterProcedurePublicationId,
        );
    },

    // The Раздел V data of the amendment decision that ordered a corrigendum.
    // Read here rather than through the amendment-decision feature, which
    // already depends on this one for its publication snapshot.
    async findCorrigendumDecisionDocumentationById(
        amendmentDecisionId: string,
    ): Promise<CorrigendumDecisionDocumentation | null> {
        const row = await getDatabaseClient().amendmentDecision.findUnique({
            where: { id: amendmentDecisionId },
            select: corrigendumDecisionDocumentationSelect,
        });

        return row ? toCorrigendumDecisionDocumentation(row) : null;
    },

    // An amendment working copy's decision is the latest one on it, ordered as
    // the amendment-decision feature orders a procedure's current decision.
    async findCorrigendumDecisionDocumentationByProcedureId(
        procedureId: string,
    ): Promise<CorrigendumDecisionDocumentation | null> {
        const row = await getDatabaseClient().amendmentDecision.findFirst({
            where: { procedureId },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: corrigendumDecisionDocumentationSelect,
        });

        return row ? toCorrigendumDecisionDocumentation(row) : null;
    },

    async findUnpairedCorrigendaMissingCorrigendumNotice(
        formKey: string,
        limit: number,
    ): Promise<string[]> {
        return findCorrigendaMissingCorrigendumNotice(formKey, false, limit);
    },

    // The procedure's publications oldest-first: the concession notice, then any
    // corrigenda in creation order.
    async findAllByProcedureId(
        procedureId: string,
    ): Promise<ProcedurePublicationListRow[]> {
        return getDatabaseClient().procedurePublication.findMany({
            where: { procedureId },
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
                corrigendumNoticeDocumentId: true,
            },
        });
    },

    // The procedure's most recent published publication — the baseline a new
    // corrigendum amends. Corrections chain off the prior version, so this is the
    // latest published corrigendum when one exists, otherwise the concession
    // notice. Ordered by the moment each notice went public rather than by row
    // creation, since a corrigendum drafted earlier can be published later;
    // publications from before that stamp existed carry no `publishedAt` and fall
    // back to creation order behind the stamped ones. The link row carries the
    // publication's identity once stamped at publication; publications from
    // before that stamp fall back to reading it off the submission.
    // A migrated corrigendum can be dated before the notice it corrects, so the
    // end of the correction chain is selected first and the dates only order
    // what remains (docs/adr/migration/migration-0006-legacy-procedures-migration.md,
    // "Notice order"). Only corrections owned by this procedure end a link: an
    // amendment's corrigendum stays on the amendment copy, published, until the
    // apply-back moves it onto the original.
    async findLatestPublishedPublication(
        procedureId: string,
    ): Promise<PublishedPublicationLink | null> {
        const row = await getDatabaseClient().procedurePublication.findFirst({
            where: {
                procedureId,
                status: PublicationFormStatus.Published,
                correctedBy: {
                    none: {
                        procedureId,
                        status: PublicationFormStatus.Published,
                    },
                },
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

    // The procedure's published notices in publication chronology, for documents
    // that must cite the procedure's publication history. Ordered by the moment
    // each notice went public rather than by row creation — a corrigendum drafted
    // earlier can be published later — with the id as a deterministic tie-breaker.
    // A corrigendum still follows the publication it corrects when a migrated one
    // is dated before it (docs/adr/migration/migration-0006-legacy-procedures-
    // migration.md, "Notice order").
    async findPublishedByProcedureId(
        procedureId: string,
    ): Promise<PublishedPublicationRecord[]> {
        const rows = await getDatabaseClient().procedurePublication.findMany({
            where: {
                procedureId,
                status: PublicationFormStatus.Published,
                publishedAt: { not: null },
            },
            orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
            select: {
                id: true,
                correctsPublicationId: true,
                kind: true,
                formKey: true,
                noticeIdentifier: true,
                publicationNumber: true,
                publishedAt: true,
                stateGazetteIssueNumber: true,
                stateGazetteIssueDate: true,
            },
        });

        return inCorrectionOrder(rows).flatMap((row) =>
            row.publishedAt === null
                ? []
                : [
                      {
                          id: row.id,
                          kind: row.kind,
                          formKey: row.formKey,
                          noticeIdentifier: row.noticeIdentifier,
                          publicationNumber: row.publicationNumber,
                          publishedAt: row.publishedAt,
                          stateGazetteIssueNumber: row.stateGazetteIssueNumber,
                          stateGazetteIssueDate: row.stateGazetteIssueDate,
                      },
                  ],
        );
    },

    // Whether the amendment already owns a corrigendum. No database constraint
    // bounds corrigenda per procedure — they stay unbounded so an original can
    // accumulate one per applied-back amendment (see docs/adr/0002-procedure-
    // amendments.md) — so this application read is the sole enforcement of the
    // one-corrigendum-per-amendment rule: it backs the idempotent create and
    // gates the "Create corrigendum" affordance.
    async findCorrigendumByProcedureId(procedureId: string): Promise<{
        readonly id: string;
        readonly publicationFormId: string;
    } | null> {
        const row = await getDatabaseClient().procedurePublication.findFirst({
            where: {
                procedureId,
                kind: ProcedurePublicationKind.Corrigendum,
            },
            select: { id: true, publicationFormId: true },
        });

        return row ?? null;
    },

    // The procedure's publication of one kind, with the form key that decides who
    // confirms its publication and the Gazette issue an officer has already
    // reported for it. Keyed on the procedure and the kind, and on no status: the
    // form key is stamped when the link is created and is immutable, while every
    // status in this flow is written by a queued handler and lags the change it
    // reports. A caller that already knows a publication is in flight — the
    // procedure's own status says so synchronously — needs only to know who has to
    // act next, and whether they already have.
    //
    // The notice is read oldest first so a later notice sharing the filter could
    // never displace the opening notice; a corrigendum newest first, because an
    // original that has accumulated corrigenda from applied-back amendments is
    // asked about the one now in flight.
    async findGazetteStateByProcedureIdAndKind(
        procedureId: string,
        kind: ProcedurePublicationKind,
    ): Promise<ProcedureNoticeGazetteState | null> {
        const row = await getDatabaseClient().procedurePublication.findFirst({
            where: { procedureId, kind },
            orderBy: {
                createdAt:
                    kind === ProcedurePublicationKind.Corrigendum
                        ? "desc"
                        : "asc",
            },
            select: {
                id: true,
                formKey: true,
                kind: true,
                status: true,
                stateGazetteIssueNumber: true,
                stateGazetteIssueDate: true,
                stateGazetteIssueDeferredAt: true,
            },
        });

        return row ?? null;
    },

    // Apply-back moves an amendment's corrigendum onto the original, so the original
    // holds every issue still owed.
    async findDeferredStateGazetteIssuesByProcedureId(
        procedureId: string,
    ): Promise<ProcedureDeferredStateGazetteIssueRow[]> {
        const rows = await getDatabaseClient().procedurePublication.findMany({
            where: {
                procedureId,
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

    // The procedure's publication of one kind, named. A procedure holds at most
    // one concession notice, and an amendment at most one corrigendum, so the
    // first match is the only one; an original that has accumulated corrigenda
    // from applied-back amendments is only ever asked for its notice.
    async findByProcedureIdAndKind(
        procedureId: string,
        kind: ProcedurePublicationKind,
    ): Promise<PublicationFormNaming | null> {
        const row = await getDatabaseClient().procedurePublication.findFirst({
            where: { procedureId, kind },
            orderBy: { createdAt: "asc" },
            select: { publicationFormId: true, formKey: true },
        });

        if (!row) {
            return null;
        }

        return {
            publicationFormId: row.publicationFormId,
            formKey: row.formKey,
            kind,
        };
    },

    async findByProcedureId(
        procedureId: string,
    ): Promise<ProcedurePublicationLink | null> {
        const row = await getDatabaseClient().procedurePublication.findFirst({
            where: { procedureId },
            select: {
                id: true,
                publicationFormId: true,
                publicationNumber: true,
                procedure: { select: { concedentOrganizationId: true } },
            },
        });

        if (!row) {
            return null;
        }

        return {
            id: row.id,
            publicationFormId: row.publicationFormId,
            publicationNumber: row.publicationNumber,
            concedentOrganizationId: row.procedure.concedentOrganizationId,
        };
    },

    async findById(
        procedurePublicationId: string,
    ): Promise<ProcedurePublicationRecord | null> {
        const row = await getDatabaseClient().procedurePublication.findUnique({
            where: { id: procedurePublicationId },
            select: {
                id: true,
                procedureId: true,
                publicationFormId: true,
                formKey: true,
                kind: true,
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
        return getDatabaseClient().procedurePublication.findMany({
            where: { publicationFormId: { in: [...publicationFormIds] } },
            select: {
                publicationFormId: true,
                formKey: true,
                kind: true,
            },
        });
    },

    // A corrigendum states the Lot ID and the Държавен вестник issue of the
    // procedure's concession notice, which is not necessarily the publication it
    // corrects: that may be an earlier corrigendum. Used only by the legacy
    // notice PDF migration, and deleted with it (src/workers/legacy-notice-pdfs/).
    async findCorrigendumNoticeReferences(
        publicationFormIds: readonly string[],
    ): Promise<CorrigendumNoticeReference[]> {
        const rows = await getDatabaseClient().procedurePublication.findMany({
            where: {
                publicationFormId: { in: [...publicationFormIds] },
                kind: ProcedurePublicationKind.Corrigendum,
            },
            select: {
                publicationFormId: true,
                procedure: {
                    select: {
                        batch: { select: { publicationNumber: true } },
                        publications: {
                            where: {
                                kind: ProcedurePublicationKind.ConcessionNotice,
                            },
                            select: {
                                stateGazetteIssueNumber: true,
                                stateGazetteIssueDate: true,
                            },
                            take: 1,
                        },
                    },
                },
            },
        });

        return rows.map(({ publicationFormId, procedure }) => {
            const [notice] = procedure.publications;

            return {
                publicationFormId,
                lotId: procedure.batch?.publicationNumber ?? null,
                noticeStateGazetteIssueNumber:
                    notice?.stateGazetteIssueNumber ?? null,
                noticeStateGazetteIssueDate:
                    notice?.stateGazetteIssueDate ?? null,
            };
        });
    },

    async findPublicationFormIdsByConcedentOrganizationId(
        concedentOrganizationId: string,
    ): Promise<string[]> {
        const rows = await getDatabaseClient().procedurePublication.findMany({
            where: {
                status: PublicationFormStatus.Draft,
                procedure: { concedentOrganizationId },
            },
            select: { publicationFormId: true },
        });

        return rows.map((row) => row.publicationFormId);
    },
};

async function findCorrigendaMissingCorrigendumNotice(
    formKey: string,
    paired: boolean,
    limit: number,
    afterProcedurePublicationId?: string,
): Promise<string[]> {
    const after = afterProcedurePublicationId ?? null;
    const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
        SELECT pp."id"
        FROM "procedure_publication" pp
        JOIN "procedure" p ON p."id" = pp."procedureId"
        JOIN "publication_form" pf ON pf."id" = pp."publicationFormId"
        WHERE pp."formKey" = ${formKey}
            AND pp."kind" = ${ProcedurePublicationKind.Corrigendum}::"ProcedurePublicationKind"
            AND pp."status" = ${PublicationFormStatus.Published}::"PublicationFormStatus"
            AND pp."publishedAt" IS NOT NULL
            AND pp."corrigendumNoticeDocumentId" IS NULL
            AND pf."isMigrated" = false
            AND (pp."amendmentDecisionId" IS NOT NULL
                OR p."amendmentOfProcedureId" IS NOT NULL) = ${paired}
            AND (${after}::uuid IS NULL OR pp."id" > ${after}::uuid)
        ORDER BY pp."id"
        LIMIT ${limit}
    `;

    return rows.map((row) => row.id);
}

function toCorrigendumDecisionDocumentation(row: {
    readonly hasDocumentationChanges: boolean | null;
    readonly documentationChanges: unknown;
}): CorrigendumDecisionDocumentation {
    return {
        hasDocumentationChanges: row.hasDocumentationChanges,
        documentationChanges:
            (row.documentationChanges as
                | CorrigendumDecisionDocumentation["documentationChanges"]
                | null) ?? [],
    };
}

function inCorrectionOrder<
    TRow extends {
        readonly id: string;
        readonly correctsPublicationId: string | null;
    },
>(rowsInDateOrder: readonly TRow[]): TRow[] {
    const ids = new Set(rowsInDateOrder.map((row) => row.id));
    const listedIds = new Set<string>();
    const waitingByCorrectedId = new Map<string, TRow[]>();
    const ordered: TRow[] = [];

    const list = (row: TRow): void => {
        ordered.push(row);
        listedIds.add(row.id);
        for (const correction of waitingByCorrectedId.get(row.id) ?? []) {
            list(correction);
        }
    };

    for (const row of rowsInDateOrder) {
        const correctedId = row.correctsPublicationId;

        if (
            correctedId !== null &&
            ids.has(correctedId) &&
            !listedIds.has(correctedId)
        ) {
            waitingByCorrectedId.set(correctedId, [
                ...(waitingByCorrectedId.get(correctedId) ?? []),
                row,
            ]);
            continue;
        }

        list(row);
    }

    return ordered;
}
