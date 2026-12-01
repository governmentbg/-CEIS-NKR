import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import {
    OpeningDecision,
    type OpeningDecisionEntryCondition,
} from "../domain/opening-decision";
import type { OpeningDecisionAnnouncementType } from "../domain/opening-decision-announcement-type";
import type { OpeningDecisionStatus } from "../domain/opening-decision-status";

type OpeningDecisionRow = Prisma.OpeningDecisionGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: OpeningDecisionRow): OpeningDecision {
    return new OpeningDecision({
        ...row,
        status: row.status as OpeningDecisionStatus,
        announcementType:
            row.announcementType as OpeningDecisionAnnouncementType | null,
        entryConditions:
            (row.entryConditions as OpeningDecisionEntryCondition[] | null) ??
            [],
    });
}

function toUpdateData(
    openingDecision: OpeningDecision,
): Prisma.OpeningDecisionUncheckedUpdateInput {
    return {
        status: openingDecision.status,
        announcementType: openingDecision.announcementType,
        additionalLegalBasis: openingDecision.additionalLegalBasis,
        hasEntryConditions: openingDecision.hasEntryConditions,
        entryConditions:
            openingDecision.entryConditions as unknown as Prisma.InputJsonValue,
        additionalOperativeClauses: openingDecision.additionalOperativeClauses,
        approvalActAuthority: openingDecision.approvalActAuthority,
        approvalActNumber: openingDecision.approvalActNumber,
        approvalActDate: openingDecision.approvalActDate,
        signatoryName: openingDecision.signatoryName,
        signedOpeningDecisionDocumentId:
            openingDecision.signedOpeningDecisionDocumentId,
        decisionNumber: openingDecision.decisionNumber,
        decisionDate: openingDecision.decisionDate,
    };
}

export const openingDecisionRepository = {
    async create(openingDecision: OpeningDecision): Promise<OpeningDecision> {
        const row = await getDatabaseClient().openingDecision.create({
            data: {
                id: openingDecision.id,
                procedureId: openingDecision.procedureId,
                isForProcedureAboveEuropeanThreshold:
                    openingDecision.isForProcedureAboveEuropeanThreshold,
                status: openingDecision.status,
                announcementType: openingDecision.announcementType,
                additionalLegalBasis: openingDecision.additionalLegalBasis,
                hasEntryConditions: openingDecision.hasEntryConditions,
                entryConditions:
                    openingDecision.entryConditions as unknown as Prisma.InputJsonValue,
                additionalOperativeClauses:
                    openingDecision.additionalOperativeClauses,
                approvalActAuthority: openingDecision.approvalActAuthority,
                approvalActNumber: openingDecision.approvalActNumber,
                approvalActDate: openingDecision.approvalActDate,
                signatoryName: openingDecision.signatoryName,
                signedOpeningDecisionDocumentId:
                    openingDecision.signedOpeningDecisionDocumentId,
                decisionNumber: openingDecision.decisionNumber,
                decisionDate: openingDecision.decisionDate,
            } satisfies OmitAuditFields<Prisma.OpeningDecisionUncheckedCreateInput> as Prisma.OpeningDecisionUncheckedCreateInput,
        });

        return toDomain(row);
    },

    async update(openingDecision: OpeningDecision): Promise<OpeningDecision> {
        const row = await getDatabaseClient().openingDecision.update({
            data: toUpdateData(openingDecision),
            where: { id: openingDecision.id },
        });

        return toDomain(row);
    },

    // Optimistic write for the signing flow, which reads the decision outside a
    // lock: the loaded updatedAt is the concurrency token, so a decision changed
    // since it was read is left untouched and null is returned instead.
    async updateIfUnchanged(
        openingDecision: OpeningDecision,
    ): Promise<OpeningDecision | null> {
        if (!openingDecision.updatedAt) {
            throw new Error(
                "An optimistic opening decision update requires an entity loaded from the database.",
            );
        }

        try {
            const row = await getDatabaseClient().openingDecision.update({
                data: toUpdateData(openingDecision),
                where: {
                    id: openingDecision.id,
                    updatedAt: openingDecision.updatedAt,
                },
            });

            return toDomain(row);
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2025"
            ) {
                return null;
            }

            throw error;
        }
    },

    async findById(id: string): Promise<OpeningDecision | null> {
        const row = await getDatabaseClient().openingDecision.findUnique({
            where: { id },
        });

        return row ? toDomain(row) : null;
    },

    async findByProcedureId(
        procedureId: string,
    ): Promise<OpeningDecision | null> {
        const row = await getDatabaseClient().openingDecision.findUnique({
            where: { procedureId },
        });

        return row ? toDomain(row) : null;
    },

    // Every procedure gets an opening decision at creation, so a hard-deleted
    // procedure's row is always FK-restricted by one — this clears it first.
    async deleteByProcedureId(procedureId: string): Promise<void> {
        await getDatabaseClient().openingDecision.delete({
            where: { procedureId },
        });
    },
};
