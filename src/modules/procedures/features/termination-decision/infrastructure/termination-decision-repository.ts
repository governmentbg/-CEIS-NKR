import "server-only";

import {
    getDatabaseClient,
    isRecordNotFoundError,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import type { NewProcedureOpeningNoticeType } from "../domain/new-procedure-opening-notice-type";
import type { RepeatProcedureConditionType } from "../domain/repeat-procedure-condition-type";
import {
    deletableTerminationDecisionStatuses,
    type TerminationContractEntryCondition,
    TerminationDecision,
    type TerminationDocumentationChange,
    type TerminationOpeningNoticeChange,
} from "../domain/termination-decision";
import type { TerminationDecisionStatus } from "../domain/termination-decision-status";
import type { TerminationDecisionType } from "../domain/termination-decision-type";
import type { TerminationLegalBasis } from "../domain/termination-legal-basis";

type TerminationDecisionRow = Prisma.TerminationDecisionGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: TerminationDecisionRow): TerminationDecision {
    return new TerminationDecision({
        ...row,
        status: row.status as TerminationDecisionStatus,
        terminationDecisionType:
            row.terminationDecisionType as TerminationDecisionType | null,
        terminationLegalBasis:
            row.terminationLegalBasis as TerminationLegalBasis | null,
        newProcedureOpeningNoticeType:
            row.newProcedureOpeningNoticeType as NewProcedureOpeningNoticeType | null,
        repeatProcedureConditionType:
            row.repeatProcedureConditionType as RepeatProcedureConditionType | null,
        contractEntryConditions:
            (row.contractEntryConditions as
                | TerminationContractEntryCondition[]
                | null) ?? [],
        openingNoticeChanges:
            (row.openingNoticeChanges as
                | TerminationOpeningNoticeChange[]
                | null) ?? [],
        documentationChanges:
            (row.documentationChanges as
                | TerminationDocumentationChange[]
                | null) ?? [],
    });
}

function toMutableData(terminationDecision: TerminationDecision) {
    return {
        status: terminationDecision.status,
        terminationDecisionType: terminationDecision.terminationDecisionType,
        terminationLegalBasis: terminationDecision.terminationLegalBasis,
        additionalLegalBasis: terminationDecision.additionalLegalBasis,
        factualCircumstances: terminationDecision.factualCircumstances,
        motives: terminationDecision.motives,
        additionalDispositiveItems:
            terminationDecision.additionalDispositiveItems,
        newProcedureConcessionName:
            terminationDecision.newProcedureConcessionName,
        newProcedureOpeningNoticeType:
            terminationDecision.newProcedureOpeningNoticeType,
        hasContractEntryConditions:
            terminationDecision.hasContractEntryConditions,
        contractEntryConditions:
            terminationDecision.contractEntryConditions as unknown as Prisma.InputJsonValue,
        repeatProcedureConditionType:
            terminationDecision.repeatProcedureConditionType,
        openingNoticeChanges:
            terminationDecision.openingNoticeChanges as unknown as Prisma.InputJsonValue,
        documentationChanges:
            terminationDecision.documentationChanges as unknown as Prisma.InputJsonValue,
        approvalActAuthority: terminationDecision.approvalActAuthority,
        approvalActNumber: terminationDecision.approvalActNumber,
        approvalActDate: terminationDecision.approvalActDate,
        signatoryName: terminationDecision.signatoryName,
        signedTerminationDecisionDocumentId:
            terminationDecision.signedTerminationDecisionDocumentId,
        decisionNumber: terminationDecision.decisionNumber,
        decisionDate: terminationDecision.decisionDate,
    };
}

function toUpdateData(
    terminationDecision: TerminationDecision,
): Prisma.TerminationDecisionUncheckedUpdateInput {
    return toMutableData(terminationDecision);
}

export const terminationDecisionRepository = {
    async create(
        terminationDecision: TerminationDecision,
    ): Promise<TerminationDecision> {
        const row = await getDatabaseClient().terminationDecision.create({
            data: {
                id: terminationDecision.id,
                procedureId: terminationDecision.procedureId,
                isForProcedureAboveEuropeanThreshold:
                    terminationDecision.isForProcedureAboveEuropeanThreshold,
                isForOpenProcedure: terminationDecision.isForOpenProcedure,
                ...toMutableData(terminationDecision),
            } satisfies OmitAuditFields<Prisma.TerminationDecisionUncheckedCreateInput> as Prisma.TerminationDecisionUncheckedCreateInput,
        });

        return toDomain(row);
    },

    async update(
        terminationDecision: TerminationDecision,
    ): Promise<TerminationDecision> {
        const row = await getDatabaseClient().terminationDecision.update({
            data: toUpdateData(terminationDecision),
            where: { id: terminationDecision.id },
        });

        return toDomain(row);
    },

    // Optimistic write for the signing flow, which reads the decision outside a
    // lock: the loaded updatedAt is the concurrency token, so a decision changed
    // since it was read is left untouched and null is returned instead.
    async updateIfUnchanged(
        terminationDecision: TerminationDecision,
    ): Promise<TerminationDecision | null> {
        if (!terminationDecision.updatedAt) {
            throw new Error(
                "An optimistic termination decision update requires an entity loaded from the database.",
            );
        }

        try {
            const row = await getDatabaseClient().terminationDecision.update({
                data: toUpdateData(terminationDecision),
                where: {
                    id: terminationDecision.id,
                    updatedAt: terminationDecision.updatedAt,
                },
            });

            return toDomain(row);
        } catch (error) {
            if (isRecordNotFoundError(error)) {
                return null;
            }

            throw error;
        }
    },

    async findById(id: string): Promise<TerminationDecision | null> {
        const row = await getDatabaseClient().terminationDecision.findUnique({
            where: { id },
        });

        return row ? toDomain(row) : null;
    },

    async findByProcedureId(
        procedureId: string,
    ): Promise<TerminationDecision | null> {
        const row = await getDatabaseClient().terminationDecision.findUnique({
            where: { procedureId },
        });

        return row ? toDomain(row) : null;
    },

    // Re-checks the status in the delete predicate itself so a decision that
    // moved past a deletable status after the domain guard ran is left
    // untouched. Returns false when nothing matched, so the caller can abort.
    async deleteByIdIfDeletable(id: string): Promise<boolean> {
        const deletableDecision = {
            id,
            status: { in: [...deletableTerminationDecisionStatuses] },
        } satisfies Prisma.TerminationDecisionWhereInput;

        await getDatabaseClient().terminationDecisionDocument.deleteMany({
            where: { terminationDecision: deletableDecision },
        });
        const { count } =
            await getDatabaseClient().terminationDecision.deleteMany({
                where: deletableDecision,
            });

        return count > 0;
    },
};
