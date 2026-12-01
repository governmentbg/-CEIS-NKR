import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import type { ConcessionStatus } from "@/modules/concessions/contract";
import {
    type PublicConcessionSubjectType,
    PublicProcedureBatchStatus,
    type PublicProcedureStatus,
    type PublicProcedureType,
    publicBatchTimelineProceduresArgs,
    publicProcedureStatuses,
    toPublicBatchTimelineProcedure,
} from "../../procedure-register";
import {
    type PublicComplaintDecisionType,
    type PublicComplaintReviewBody,
    type PublicProcedureDocumentType,
    PublicProcedurePublicationKind,
    PublicSignedDecisionKind,
    type PublicTerminationDecisionType,
} from "../domain/public-procedure-detail-query";
import type {
    PublicProcedureComplaint,
    PublicProcedureDetail,
    PublicProcedureDocument,
    PublicProcedurePublication,
    PublicSignedDecision,
} from "./models/public-procedure-detail-read-models";

// This module reads tables that other modules own (see the read-model module
// rules in docs/modular-monolith.md). One public registry file is the procedure,
// both of its concedents, the concession it produced, its published notices, its
// signed decisions, its public documents and its published complaints — six
// modules' worth of tables that only mean anything presented together, so they
// are selected here rather than stitched from several module contracts.

const concessionNoticeKind = "CONCESSION_NOTICE";
const publishedPublicationStatus = "published";
const signedDecisionStatus = "SIGNED";
const publishedNoticeWhere = {
    kind: concessionNoticeKind,
    status: publishedPublicationStatus,
    publishedAt: { not: null },
} as const;
const secondRankedSelectionDecisionKind = "SECOND_RANKED";
const activeProcedureDocumentStatus = "ACTIVE";
// Publishing is the act that makes the complaint PDF and its decisions public
// (docs/adr/0018, docs/adr/0035).
const publishedComplaintStatus = "PUBLISHED";

type SignedDecisionRow = {
    readonly id: string;
    readonly status: string;
    readonly decisionNumber: string | null;
    readonly decisionDate: Date | null;
};

/**
 * A decision belongs to the public registry file only once it is signed and its
 * signed file has been uploaded — signature is the publication act, and an
 * unsigned draft is internal workspace state.
 */
function toSignedDecision(
    kind: PublicSignedDecisionKind,
    row: SignedDecisionRow | null,
    signedDocumentId: string | null | undefined,
): PublicSignedDecision | null {
    if (row?.status !== signedDecisionStatus || signedDocumentId == null) {
        return null;
    }

    return {
        id: row.id,
        kind,
        decisionNumber: row.decisionNumber,
        decisionDate: row.decisionDate,
        terminationDecisionType: null,
    };
}

type TerminationDecisionRow = SignedDecisionRow & {
    readonly signedTerminationDecisionDocumentId: string | null;
    readonly terminationDecisionType: string | null;
};

function toSignedTerminationDecision(
    row: TerminationDecisionRow | null,
): PublicSignedDecision | null {
    const decision = toSignedDecision(
        PublicSignedDecisionKind.Termination,
        row,
        row?.signedTerminationDecisionDocumentId,
    );

    return (
        decision && {
            ...decision,
            terminationDecisionType:
                (row?.terminationDecisionType as PublicTerminationDecisionType | null) ??
                null,
        }
    );
}

const signedDecisionSelect = {
    id: true,
    status: true,
    decisionNumber: true,
    decisionDate: true,
} as const;

const terminationDecisionSelect = {
    select: {
        ...signedDecisionSelect,
        signedTerminationDecisionDocumentId: true,
        terminationDecisionType: true,
    },
} as const;

export const publicProcedureDetailReadOnlyRepository = {
    /**
     * The visibility rule the register applies: the procedure has reached a
     * post-publication status, is an original rather than an amendment working
     * copy, and has published its notice, unless the previous registry published
     * it only in TED and it was migrated without one (ADR migration-0006).
     */
    async findDetailById(
        procedureId: string,
    ): Promise<PublicProcedureDetail | null> {
        const procedure = await getDatabaseClient().procedure.findFirst({
            where: {
                id: procedureId,
                amendmentOfProcedureId: null,
                status: { in: [...publicProcedureStatuses] },
                OR: [
                    { publications: { some: publishedNoticeWhere } },
                    { isMigrated: true },
                ],
            },
            select: {
                id: true,
                batch: {
                    select: {
                        id: true,
                        publicationNumber: true,
                        status: true,
                        closedOn: true,
                        closingDocumentId: true,
                        procedures: publicBatchTimelineProceduresArgs,
                    },
                },
                concessionName: true,
                isAboveEuropeanThreshold: true,
                status: true,
                procedureType: true,
                concessionSubjectType: true,
                subjectShortDescription: true,
                estimatedValueEur: true,
                estimatedValueBgn: true,
                maxDurationMonths: true,
                submissionDeadline: true,
                concedentName: true,
                organization: {
                    select: {
                        concedent: {
                            select: { concedentType: true },
                        },
                    },
                },
                jointConcedents: {
                    select: { concedentName: true },
                    orderBy: { position: "asc" },
                },
                concession: {
                    select: {
                        id: true,
                        publicationNumber: true,
                        status: true,
                    },
                },
                // Prisma cannot filter a to-one relation in `select`, so
                // the signed-only rule is applied in the mapper below.
                openingDecision: {
                    select: {
                        ...signedDecisionSelect,
                        signedOpeningDecisionDocumentId: true,
                    },
                },
                concessionaireSelectionDecisions: {
                    where: {
                        status: signedDecisionStatus,
                        signedDocumentId: { not: null },
                    },
                    orderBy: { kind: "asc" },
                    select: {
                        ...signedDecisionSelect,
                        kind: true,
                    },
                },
                terminationDecision: terminationDecisionSelect,
                // A repeat is opened by the decision that terminated its
                // predecessor, not by an opening decision of its own (ADR 0039).
                repeatOf: {
                    select: { terminationDecision: terminationDecisionSelect },
                },
                amendmentDecisions: {
                    where: {
                        status: signedDecisionStatus,
                        signedAmendmentDecisionDocumentId: {
                            not: null,
                        },
                    },
                    orderBy: [{ decisionDate: "asc" }, { id: "asc" }],
                    select: {
                        ...signedDecisionSelect,
                        signedAmendmentDecisionDocumentId: true,
                    },
                },
                publications: {
                    where: {
                        status: publishedPublicationStatus,
                        publishedAt: { not: null },
                    },
                    orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
                    select: {
                        id: true,
                        kind: true,
                        formKey: true,
                        publishedAt: true,
                        publicationFormId: true,
                        stateGazetteIssueNumber: true,
                        stateGazetteIssueDate: true,
                        corrigendumNoticeDocumentId: true,
                    },
                },
            },
        });

        if (!procedure) {
            return null;
        }

        const concedentType = procedure.organization.concedent?.concedentType;
        const concession = procedure.concession;

        // Lifecycle order: opened, amended, awarded, awarded to the second-ranked
        // participant, terminated. Both award decisions are listed and neither is
        // marked superseded: both were really issued, and the second decision
        // states the ground on which it supersedes the first.
        const signedDecisions = [
            procedure.repeatOf
                ? toSignedTerminationDecision(
                      procedure.repeatOf.terminationDecision,
                  )
                : toSignedDecision(
                      PublicSignedDecisionKind.Opening,
                      procedure.openingDecision,
                      procedure.openingDecision
                          ?.signedOpeningDecisionDocumentId,
                  ),
            ...procedure.amendmentDecisions.map(
                (decision): PublicSignedDecision => ({
                    id: decision.id,
                    kind: PublicSignedDecisionKind.Amendment,
                    decisionNumber: decision.decisionNumber,
                    decisionDate: decision.decisionDate,
                    terminationDecisionType: null,
                }),
            ),
            ...procedure.concessionaireSelectionDecisions.map(
                (decision): PublicSignedDecision => ({
                    id: decision.id,
                    kind:
                        decision.kind === secondRankedSelectionDecisionKind
                            ? PublicSignedDecisionKind.SecondRankConcessionaireSelection
                            : PublicSignedDecisionKind.ConcessionaireSelection,
                    decisionNumber: decision.decisionNumber,
                    decisionDate: decision.decisionDate,
                    terminationDecisionType: null,
                }),
            ),
            toSignedTerminationDecision(procedure.terminationDecision),
        ].filter((decision): decision is PublicSignedDecision =>
            Boolean(decision),
        );

        const batch = procedure.batch;
        // Only closing publishes the closing document: one attached to an open
        // file can still be replaced, so it stays private until then.
        const hasPublicClosingDocument =
            batch?.status === PublicProcedureBatchStatus.Closed &&
            batch.closingDocumentId !== null;

        const publicationFormDocumentStates =
            await findPublicationFormDocumentStates(
                procedure.publications.map(
                    (publication) => publication.publicationFormId,
                ),
            );

        const publications: PublicProcedurePublication[] =
            procedure.publications.map((publication) => {
                const form = publicationFormDocumentStates.get(
                    publication.publicationFormId,
                );
                const hasExportedDocument = form?.hasExportedDocument === true;
                const hasCorrigendumNotice =
                    isCorrigendumWithCorrigendumNotice(publication);

                return {
                    id: publication.id,
                    kind: publication.kind as PublicProcedurePublicationKind,
                    formKey: publication.formKey,
                    // Non-null by the `publishedAt: { not: null }` filter,
                    // which Prisma's generated type cannot narrow.
                    publishedAt: publication.publishedAt as Date,
                    hasDocument: hasCorrigendumNotice
                        ? publication.corrigendumNoticeDocumentId !== null
                        : hasExportedDocument,
                    hasConsolidatedDocument:
                        hasCorrigendumNotice && hasExportedDocument,
                    stateGazetteIssueNumber:
                        publication.stateGazetteIssueNumber,
                    stateGazetteIssueDate: publication.stateGazetteIssueDate,
                };
            });

        return {
            id: procedure.id,
            publicationNumber: batch?.publicationNumber ?? null,
            batchStatus: (batch?.status as PublicProcedureBatchStatus) ?? null,
            batchClosedOn: batch?.closedOn ?? null,
            batchClosingDocument:
                batch && hasPublicClosingDocument
                    ? { batchId: batch.id }
                    : null,
            batchProcedures:
                batch?.procedures.map(toPublicBatchTimelineProcedure) ?? [],
            concessionName: procedure.concessionName,
            isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
            status: procedure.status as PublicProcedureStatus,
            procedureType:
                procedure.procedureType as PublicProcedureType | null,
            concessionSubjectType:
                procedure.concessionSubjectType as PublicConcessionSubjectType | null,
            subjectShortDescription: procedure.subjectShortDescription,
            // A Prisma Decimal cannot cross into a client component, so the
            // value is converted here rather than at the boundary.
            estimatedValueEur: procedure.estimatedValueEur?.toNumber() ?? null,
            estimatedValueBgn: procedure.estimatedValueBgn?.toNumber() ?? null,
            maxDurationMonths: procedure.maxDurationMonths,
            submissionDeadline: procedure.submissionDeadline,
            isJointConcession: procedure.jointConcedents.length > 0,
            concedentName: procedure.concedentName,
            concedentType: (concedentType as ConcedentType) ?? null,
            jointConcedentNames: procedure.jointConcedents.map(
                ({ concedentName }) => concedentName,
            ),
            noticePublishedAt:
                publications.find(
                    (publication) => publication.kind === concessionNoticeKind,
                )?.publishedAt ?? null,
            // A concession only carries a publication number once it has been
            // opened, so this drops one that is still being prepared rather
            // than exposing it publicly.
            concession:
                concession?.publicationNumber != null
                    ? {
                          id: concession.id,
                          publicationNumber: concession.publicationNumber,
                          status: concession.status as ConcessionStatus,
                      }
                    : null,
            signedDecisions,
            publications,
        };
    },

    /**
     * The public documents of one procedure, every public version included so
     * the page can offer the document's history. Procedure visibility is taken
     * as given: the page resolves `findDetailById` first and stops on a miss, so
     * this never runs for a procedure the public may not see.
     */
    async findPublicDocumentsById(
        procedureId: string,
    ): Promise<readonly PublicProcedureDocument[]> {
        const rows = await getDatabaseClient().procedureDocument.findMany({
            where: {
                procedureId,
                status: activeProcedureDocumentStatus,
                isPublic: true,
            },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                type: true,
                description: true,
                entries: {
                    where: { isPublic: true },
                    orderBy: { createdAt: "desc" },
                    select: {
                        id: true,
                        documentId: true,
                        activeUntil: true,
                        createdAt: true,
                    },
                },
            },
        });

        const documentNamesById = await findDocumentNamesById(
            rows.flatMap((row) => row.entries.map((entry) => entry.documentId)),
        );

        // A document whose every version is private has nothing to offer, so it
        // is dropped rather than rendered as an empty row.
        return rows.flatMap((row) =>
            row.entries.length === 0
                ? []
                : [
                      {
                          id: row.id,
                          type: row.type as PublicProcedureDocumentType,
                          description: row.description,
                          versions: row.entries.map((entry) => ({
                              entryId: entry.id,
                              documentName:
                                  documentNamesById.get(entry.documentId) ?? "",
                              isCurrent: entry.activeUntil === null,
                              publishedAt: entry.createdAt,
                          })),
                      },
                  ],
        );
    },

    /**
     * The published complaints, oldest first, each with its decisions and
     * rulings. Like the documents query this takes the procedure's visibility
     * as given, since the page stops on a missing detail before asking for these.
     */
    async findPublicComplaintsById(
        procedureId: string,
    ): Promise<readonly PublicProcedureComplaint[]> {
        const rows = await getDatabaseClient().procedureComplaint.findMany({
            where: {
                procedureId,
                status: publishedComplaintStatus,
                complaintDocumentId: { not: null },
            },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                complaintDocumentId: true,
                decisions: {
                    orderBy: { createdAt: "asc" },
                    select: {
                        id: true,
                        type: true,
                        decisionNumber: true,
                        decisionDate: true,
                        reviewBody: true,
                        documentId: true,
                    },
                },
            },
        });

        const documentNamesById = await findDocumentNamesById(
            rows.flatMap((row) => [
                ...(row.complaintDocumentId === null
                    ? []
                    : [row.complaintDocumentId]),
                ...row.decisions.map((decision) => decision.documentId),
            ]),
        );
        const documentName = (documentId: string | null): string =>
            (documentId && documentNamesById.get(documentId)) || "";

        return rows.map((row) => ({
            id: row.id,
            documentName: documentName(row.complaintDocumentId),
            decisions: row.decisions.map((decision) => ({
                id: decision.id,
                type: decision.type as PublicComplaintDecisionType,
                decisionNumber: decision.decisionNumber,
                decisionDate: decision.decisionDate,
                reviewBody: decision.reviewBody as PublicComplaintReviewBody,
                documentName: documentName(decision.documentId),
            })),
        }));
    },
};

// Mirrors the procedures module: only the correction of the below-threshold
// opening notice has a correction notice of its own, unless it was migrated
// from the legacy register
// (docs/adr/0036-bg-procedure-corrigendum-notice-document.md).
function isCorrigendumWithCorrigendumNotice(publication: {
    readonly kind: string;
    readonly formKey: string;
}): boolean {
    return (
        publication.kind === PublicProcedurePublicationKind.Corrigendum &&
        publication.formKey === BgPublicationFormKey.ProcedureOpeningNotice
    );
}

type PublicationFormDocumentState = {
    readonly hasExportedDocument: boolean;
};

// The publication form belongs to a building block and carries no relation to
// the procedure's link row, so which notices have a stored document is resolved
// with a separate lookup keyed by the form ids the procedure already named.
async function findPublicationFormDocumentStates(
    publicationFormIds: readonly string[],
): Promise<ReadonlyMap<string, PublicationFormDocumentState>> {
    if (publicationFormIds.length === 0) {
        return new Map();
    }

    const forms = await getDatabaseClient().publicationForm.findMany({
        where: { id: { in: [...publicationFormIds] } },
        select: { id: true, exportedDocumentId: true },
    });

    return new Map(
        forms.map((form) => [
            form.id,
            {
                hasExportedDocument: form.exportedDocumentId !== null,
            },
        ]),
    );
}

// The Document back-relation is @ignore'd on module models (Document is a
// building block), so file names are resolved with a separate lookup rather
// than a relation traversal.
async function findDocumentNamesById(
    documentIds: readonly string[],
): Promise<Map<string, string>> {
    if (documentIds.length === 0) {
        return new Map();
    }

    const documents = await getDatabaseClient().document.findMany({
        where: { id: { in: [...documentIds] } },
        select: { id: true, name: true },
    });

    return new Map(documents.map((document) => [document.id, document.name]));
}
