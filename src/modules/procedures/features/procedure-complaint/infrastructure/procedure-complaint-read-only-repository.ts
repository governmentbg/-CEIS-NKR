import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { ProcedureStatus } from "../../procedure";
import type { ComplainantType } from "../domain/complainant-type";
import type { ComplaintReviewBody } from "../domain/complaint-review-body";
import type { ComplaintSubject } from "../domain/complaint-subject";
import type { ProcedureComplaintDecisionType } from "../domain/procedure-complaint-decision-type";
import type { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";

export type ProcedureComplaintLatestDecision = {
    readonly type: ProcedureComplaintDecisionType;
    readonly reviewBody: ComplaintReviewBody;
    readonly decisionDate: Date;
};

export type ProcedureComplaintListItem = {
    readonly id: string;
    readonly status: ProcedureComplaintStatus;
    readonly complaintRegNumber: string | null;
    readonly complaintSubmitDate: Date | null;
    readonly complaintReceiptDate: Date | null;
    readonly reviewBody: ComplaintReviewBody | null;
    /** The decision with the latest decision date (ties by entry order); null while there is none. */
    readonly latestDecision: ProcedureComplaintLatestDecision | null;
};

export type ProcedureComplaintDocumentView = {
    readonly documentId: string;
    readonly documentName: string;
};

export type ProcedureComplaintDecisionView = {
    readonly id: string;
    readonly type: ProcedureComplaintDecisionType;
    readonly reviewBody: ComplaintReviewBody;
    readonly decisionNumber: string;
    readonly decisionDate: Date;
    readonly document: ProcedureComplaintDocumentView;
};

export type ProcedureComplaintDetailView = {
    readonly id: string;
    readonly procedureId: string;
    readonly status: ProcedureComplaintStatus;
    readonly complainantType: ComplainantType | null;
    readonly complainantName: string | null;
    readonly complainantRepresentative: string | null;
    readonly isParticipant: boolean | null;
    readonly complaintRegNumber: string | null;
    readonly complaintSubmitDate: Date | null;
    readonly complaintReceiptDate: Date | null;
    readonly reviewBody: ComplaintReviewBody | null;
    readonly complaintSubject: readonly ComplaintSubject[];
    readonly complaintDocument: ProcedureComplaintDocumentView | null;
    readonly additionalDocuments: readonly ProcedureComplaintDocumentView[];
    /** Oldest first. */
    readonly decisions: readonly ProcedureComplaintDecisionView[];
};

// What the anonymous download of a complaint file needs to decide visibility:
// the complaint's status is the publication flag, and the parent procedure must
// itself be public.
export type PublicComplaintDocumentDownloadTarget = {
    readonly status: ProcedureComplaintStatus;
    readonly documentId: string | null;
    readonly procedureStatus: ProcedureStatus;
    readonly isAmendmentWorkingCopy: boolean;
};

const detailSelect = {
    id: true,
    procedureId: true,
    status: true,
    complainantType: true,
    complainantName: true,
    complainantRepresentative: true,
    isParticipant: true,
    complaintRegNumber: true,
    complaintSubmitDate: true,
    complaintReceiptDate: true,
    reviewBody: true,
    complaintSubject: true,
    complaintDocumentId: true,
    additionalDocuments: {
        select: { documentId: true },
        orderBy: { createdAt: "asc" },
    },
    decisions: {
        select: {
            id: true,
            type: true,
            reviewBody: true,
            decisionNumber: true,
            decisionDate: true,
            documentId: true,
        },
        orderBy: { createdAt: "asc" },
    },
} as const;

const publicDownloadComplaintSelect = {
    status: true,
    procedure: {
        select: { status: true, amendmentOfProcedureId: true },
    },
} as const;

type PublicDownloadComplaintRow = {
    readonly status: string;
    readonly procedure: {
        readonly status: string;
        readonly amendmentOfProcedureId: string | null;
    };
};

export const procedureComplaintReadOnlyRepository = {
    // Newest first: the complaints still being worked on are the ones the
    // concedent reaches for.
    async findByProcedureId(
        procedureId: string,
    ): Promise<ProcedureComplaintListItem[]> {
        const rows = await getDatabaseClient().procedureComplaint.findMany({
            where: { procedureId },
            select: {
                id: true,
                status: true,
                complaintRegNumber: true,
                complaintSubmitDate: true,
                complaintReceiptDate: true,
                reviewBody: true,
                decisions: {
                    select: {
                        type: true,
                        reviewBody: true,
                        decisionDate: true,
                    },
                    orderBy: [{ decisionDate: "desc" }, { createdAt: "desc" }],
                    take: 1,
                },
            },
            orderBy: { createdAt: "desc" },
        });

        return rows.map(({ decisions: [latestDecision], ...row }) => ({
            ...row,
            status: row.status as ProcedureComplaintStatus,
            reviewBody: row.reviewBody as ComplaintReviewBody | null,
            latestDecision: latestDecision
                ? {
                      type: latestDecision.type as ProcedureComplaintDecisionType,
                      reviewBody:
                          latestDecision.reviewBody as ComplaintReviewBody,
                      decisionDate: latestDecision.decisionDate,
                  }
                : null,
        }));
    },

    // Scoped by procedure id as well as complaint id, so a complaint belonging to
    // another procedure cannot be rendered under this one's route by editing the
    // URL.
    async findDetailView(input: {
        readonly procedureId: string;
        readonly procedureComplaintId: string;
    }): Promise<ProcedureComplaintDetailView | null> {
        const row = await getDatabaseClient().procedureComplaint.findFirst({
            where: {
                id: input.procedureComplaintId,
                procedureId: input.procedureId,
            },
            select: detailSelect,
        });

        if (!row) {
            return null;
        }

        const additionalDocumentIds = row.additionalDocuments.map(
            (document) => document.documentId,
        );
        const documentNamesById = await findDocumentNamesById([
            row.complaintDocumentId,
            ...additionalDocumentIds,
            ...row.decisions.map((decision) => decision.documentId),
        ]);
        const { complaintDocumentId, ...fields } = row;

        return {
            ...fields,
            status: row.status as ProcedureComplaintStatus,
            complainantType: row.complainantType as ComplainantType | null,
            reviewBody: row.reviewBody as ComplaintReviewBody | null,
            complaintSubject: row.complaintSubject as ComplaintSubject[],
            complaintDocument:
                complaintDocumentId === null
                    ? null
                    : toDocumentView(complaintDocumentId, documentNamesById),
            additionalDocuments: additionalDocumentIds.map((documentId) =>
                toDocumentView(documentId, documentNamesById),
            ),
            decisions: row.decisions.map((decision) => ({
                id: decision.id,
                type: decision.type as ProcedureComplaintDecisionType,
                reviewBody: decision.reviewBody as ComplaintReviewBody,
                decisionNumber: decision.decisionNumber,
                decisionDate: decision.decisionDate,
                document: toDocumentView(
                    decision.documentId,
                    documentNamesById,
                ),
            })),
        };
    },

    async findPublicDownloadTargetById(
        procedureComplaintId: string,
    ): Promise<PublicComplaintDocumentDownloadTarget | null> {
        const row = await getDatabaseClient().procedureComplaint.findUnique({
            where: { id: procedureComplaintId },
            select: {
                ...publicDownloadComplaintSelect,
                complaintDocumentId: true,
            },
        });

        return row
            ? toPublicDownloadTarget(row, row.complaintDocumentId)
            : null;
    },

    async findPublicDecisionDownloadTargetById(
        decisionId: string,
    ): Promise<PublicComplaintDocumentDownloadTarget | null> {
        const row =
            await getDatabaseClient().procedureComplaintDecision.findUnique({
                where: { id: decisionId },
                select: {
                    documentId: true,
                    procedureComplaint: {
                        select: publicDownloadComplaintSelect,
                    },
                },
            });

        return row
            ? toPublicDownloadTarget(row.procedureComplaint, row.documentId)
            : null;
    },
};

function toPublicDownloadTarget(
    complaint: PublicDownloadComplaintRow,
    documentId: string | null,
): PublicComplaintDocumentDownloadTarget {
    return {
        status: complaint.status as ProcedureComplaintStatus,
        documentId,
        procedureStatus: complaint.procedure.status as ProcedureStatus,
        isAmendmentWorkingCopy:
            complaint.procedure.amendmentOfProcedureId !== null,
    };
}

function toDocumentView(
    documentId: string,
    documentNamesById: Map<string, string>,
): ProcedureComplaintDocumentView {
    return {
        documentId,
        documentName: documentNamesById.get(documentId) ?? "",
    };
}

// The Document back-relation is @ignore'd on module models (Document is a
// building-block), so file names are resolved with a separate lookup rather than
// a relation traversal.
async function findDocumentNamesById(
    documentIds: readonly (string | null)[],
): Promise<Map<string, string>> {
    const presentIds = documentIds.filter(
        (documentId): documentId is string => documentId !== null,
    );

    if (presentIds.length === 0) {
        return new Map();
    }

    const documents = await getDatabaseClient().document.findMany({
        where: { id: { in: presentIds } },
        select: { id: true, name: true },
    });

    return new Map(documents.map((document) => [document.id, document.name]));
}
