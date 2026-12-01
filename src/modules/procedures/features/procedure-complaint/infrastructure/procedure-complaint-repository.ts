import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import type { ComplainantType } from "../domain/complainant-type";
import type { ComplaintReviewBody } from "../domain/complaint-review-body";
import type { ComplaintSubject } from "../domain/complaint-subject";
import { ProcedureComplaint } from "../domain/procedure-complaint";
import type { ProcedureComplaintDecision } from "../domain/procedure-complaint-decision";
import type { ProcedureComplaintDecisionType } from "../domain/procedure-complaint-decision-type";
import type { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";

const childrenInclude = {
    additionalDocuments: { orderBy: { createdAt: "asc" } },
    decisions: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.ProcedureComplaintInclude;

type ProcedureComplaintRow = Prisma.ProcedureComplaintGetPayload<{
    include: typeof childrenInclude;
}>;

function toDomain(row: ProcedureComplaintRow): ProcedureComplaint {
    return new ProcedureComplaint({
        ...row,
        status: row.status as ProcedureComplaintStatus,
        complainantType: row.complainantType as ComplainantType | null,
        reviewBody: row.reviewBody as ComplaintReviewBody | null,
        complaintSubject: row.complaintSubject as ComplaintSubject[],
        decisions: row.decisions.map((decision) => ({
            ...decision,
            type: decision.type as ProcedureComplaintDecisionType,
            reviewBody: decision.reviewBody as ComplaintReviewBody,
        })),
    });
}

function toWriteData(
    procedureComplaint: ProcedureComplaint,
): Omit<
    OmitAuditFields<Prisma.ProcedureComplaintUncheckedCreateInput>,
    "id" | "procedureId" | "additionalDocuments" | "decisions"
> {
    return {
        status: procedureComplaint.status,
        complainantType: procedureComplaint.complainantType,
        complainantName: procedureComplaint.complainantName,
        complainantRepresentative: procedureComplaint.complainantRepresentative,
        isParticipant: procedureComplaint.isParticipant,
        complaintRegNumber: procedureComplaint.complaintRegNumber,
        complaintSubmitDate: procedureComplaint.complaintSubmitDate,
        complaintReceiptDate: procedureComplaint.complaintReceiptDate,
        reviewBody: procedureComplaint.reviewBody,
        complaintSubject: procedureComplaint.complaintSubject,
        complaintDocumentId: procedureComplaint.complaintDocumentId,
    };
}

export const procedureComplaintRepository = {
    // A DRAFT complaint is created empty, so it never carries children.
    async create(
        procedureComplaint: ProcedureComplaint,
    ): Promise<ProcedureComplaint> {
        const row = await getDatabaseClient().procedureComplaint.create({
            data: {
                id: procedureComplaint.id,
                procedureId: procedureComplaint.procedureId,
                ...toWriteData(procedureComplaint),
            } satisfies OmitAuditFields<Prisma.ProcedureComplaintUncheckedCreateInput> as Prisma.ProcedureComplaintUncheckedCreateInput,
            include: childrenInclude,
        });

        return toDomain(row);
    },

    // Children are written one by one: bulk writes are disabled on audited
    // tables, and every collection is capped at twenty, so a row per file keeps
    // the audit trail without a real cost. Accompanying documents are diffed
    // against the stored rows; decisions are append-only, so the new ones are
    // inserted and the stored ones are never touched.
    async update(
        procedureComplaint: ProcedureComplaint,
    ): Promise<ProcedureComplaint> {
        await syncAdditionalDocuments(procedureComplaint);
        await insertNewDecisions(procedureComplaint.decisions);

        const row = await getDatabaseClient().procedureComplaint.update({
            data: toWriteData(
                procedureComplaint,
            ) satisfies Prisma.ProcedureComplaintUncheckedUpdateInput,
            where: { id: procedureComplaint.id },
            include: childrenInclude,
        });

        return toDomain(row);
    },

    async findById(id: string): Promise<ProcedureComplaint | null> {
        const row = await getDatabaseClient().procedureComplaint.findUnique({
            where: { id },
            include: childrenInclude,
        });

        return row ? toDomain(row) : null;
    },

    // Serializes every write that touches one procedure's complaints: a
    // publish, a decision or a ruling recorded twice at the same moment would
    // otherwise each pass the entity's checks on a copy read before the other
    // committed. The lock is held to the commit.
    async lockByProcedureId(procedureId: string): Promise<void> {
        await getDatabaseClient().$queryRaw`
            SELECT "id" FROM "procedure_complaint"
            WHERE "procedureId" = ${procedureId}::uuid
            FOR UPDATE
        `;
    },

    async deleteById(id: string): Promise<void> {
        await getDatabaseClient().procedureComplaintAdditionalDocument.deleteMany(
            { where: { procedureComplaintId: id } },
        );
        await getDatabaseClient().procedureComplaint.delete({ where: { id } });
    },
};

async function syncAdditionalDocuments(
    procedureComplaint: ProcedureComplaint,
): Promise<void> {
    const database = getDatabaseClient();
    const storedChildren =
        await database.procedureComplaintAdditionalDocument.findMany({
            where: { procedureComplaintId: procedureComplaint.id },
            select: { id: true },
        });
    const keptChildIds = new Set(
        procedureComplaint.additionalDocuments.map((document) => document.id),
    );
    const storedChildIds = new Set(storedChildren.map((child) => child.id));

    for (const child of storedChildren) {
        if (!keptChildIds.has(child.id)) {
            await database.procedureComplaintAdditionalDocument.delete({
                where: { id: child.id },
            });
        }
    }

    for (const document of procedureComplaint.additionalDocuments) {
        if (!storedChildIds.has(document.id)) {
            await database.procedureComplaintAdditionalDocument.create({
                data: {
                    id: document.id,
                    procedureComplaintId: document.procedureComplaintId,
                    documentId: document.documentId,
                } satisfies OmitAuditFields<Prisma.ProcedureComplaintAdditionalDocumentUncheckedCreateInput> as Prisma.ProcedureComplaintAdditionalDocumentUncheckedCreateInput,
            });
        }
    }
}

async function insertNewDecisions(
    decisions: readonly ProcedureComplaintDecision[],
): Promise<void> {
    if (decisions.length === 0) {
        return;
    }

    const database = getDatabaseClient();
    const storedDecisions = await database.procedureComplaintDecision.findMany({
        where: { id: { in: decisions.map((decision) => decision.id) } },
        select: { id: true },
    });
    const storedDecisionIds = new Set(storedDecisions.map((row) => row.id));

    for (const decision of decisions) {
        if (!storedDecisionIds.has(decision.id)) {
            await database.procedureComplaintDecision.create({
                data: {
                    id: decision.id,
                    procedureComplaintId: decision.procedureComplaintId,
                    type: decision.type,
                    reviewBody: decision.reviewBody,
                    decisionNumber: decision.decisionNumber,
                    decisionDate: decision.decisionDate,
                    documentId: decision.documentId,
                } satisfies OmitAuditFields<Prisma.ProcedureComplaintDecisionUncheckedCreateInput> as Prisma.ProcedureComplaintDecisionUncheckedCreateInput,
            });
        }
    }
}
