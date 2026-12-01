import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import {
    AmendmentDecision,
    type DocumentationChange,
} from "../domain/amendment-decision";
import type { AmendmentDecisionLegalBasis } from "../domain/amendment-decision-legal-basis";
import type { AmendmentDecisionStatus } from "../domain/amendment-decision-status";

type AmendmentDecisionRow = Prisma.AmendmentDecisionGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: AmendmentDecisionRow): AmendmentDecision {
    return new AmendmentDecision({
        ...row,
        status: row.status as AmendmentDecisionStatus,
        legalBasisCorrection:
            row.legalBasisCorrection as AmendmentDecisionLegalBasis[],
        documentationChanges:
            (row.documentationChanges as DocumentationChange[] | null) ?? [],
    });
}

function toUpdateData(
    amendmentDecision: AmendmentDecision,
): Prisma.AmendmentDecisionUncheckedUpdateInput {
    return {
        status: amendmentDecision.status,
        legalBasisCorrection: amendmentDecision.legalBasisCorrection,
        additionalLegalBasis: amendmentDecision.additionalLegalBasis,
        factualCircumstances: amendmentDecision.factualCircumstances,
        hasDocumentationChanges: amendmentDecision.hasDocumentationChanges,
        documentationChanges:
            amendmentDecision.documentationChanges as unknown as Prisma.InputJsonValue,
        additionalDispositiveItems:
            amendmentDecision.additionalDispositiveItems,
        signatoryName: amendmentDecision.signatoryName,
        signedAmendmentDecisionDocumentId:
            amendmentDecision.signedAmendmentDecisionDocumentId,
        decisionNumber: amendmentDecision.decisionNumber,
        decisionDate: amendmentDecision.decisionDate,
    };
}

export const amendmentDecisionRepository = {
    async create(
        amendmentDecision: AmendmentDecision,
    ): Promise<AmendmentDecision> {
        const row = await getDatabaseClient().amendmentDecision.create({
            data: {
                id: amendmentDecision.id,
                procedureId: amendmentDecision.procedureId,
                status: amendmentDecision.status,
                legalBasisCorrection: amendmentDecision.legalBasisCorrection,
                additionalLegalBasis: amendmentDecision.additionalLegalBasis,
                factualCircumstances: amendmentDecision.factualCircumstances,
                hasDocumentationChanges:
                    amendmentDecision.hasDocumentationChanges,
                documentationChanges:
                    amendmentDecision.documentationChanges as unknown as Prisma.InputJsonValue,
                additionalDispositiveItems:
                    amendmentDecision.additionalDispositiveItems,
                signatoryName: amendmentDecision.signatoryName,
                signedAmendmentDecisionDocumentId:
                    amendmentDecision.signedAmendmentDecisionDocumentId,
                decisionNumber: amendmentDecision.decisionNumber,
                decisionDate: amendmentDecision.decisionDate,
            } satisfies OmitAuditFields<Prisma.AmendmentDecisionUncheckedCreateInput> as Prisma.AmendmentDecisionUncheckedCreateInput,
        });

        return toDomain(row);
    },

    async update(
        amendmentDecision: AmendmentDecision,
    ): Promise<AmendmentDecision> {
        const row = await getDatabaseClient().amendmentDecision.update({
            data: toUpdateData(amendmentDecision),
            where: { id: amendmentDecision.id },
        });

        return toDomain(row);
    },

    // Optimistic write for the signing flow, which reads the decision outside a
    // lock: the loaded updatedAt is the concurrency token, so a decision changed
    // since it was read is left untouched and null is returned instead.
    async updateIfUnchanged(
        amendmentDecision: AmendmentDecision,
    ): Promise<AmendmentDecision | null> {
        if (!amendmentDecision.updatedAt) {
            throw new Error(
                "An optimistic amendment decision update requires an entity loaded from the database.",
            );
        }

        try {
            const row = await getDatabaseClient().amendmentDecision.update({
                data: toUpdateData(amendmentDecision),
                where: {
                    id: amendmentDecision.id,
                    updatedAt: amendmentDecision.updatedAt,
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

    async findById(id: string): Promise<AmendmentDecision | null> {
        const row = await getDatabaseClient().amendmentDecision.findUnique({
            where: { id },
        });

        return row ? toDomain(row) : null;
    },

    // The procedure's current decision. A procedure holds many decisions over
    // time — apply-back moves each applied amendment's signed decision onto the
    // original — so the most recently created one is the live one, and the older
    // ones are the original's history.
    async findByProcedureId(
        procedureId: string,
    ): Promise<AmendmentDecision | null> {
        const row = await getDatabaseClient().amendmentDecision.findFirst({
            where: { procedureId },
            // `createdAt` is not unique; the `id` tie-breaker mirrors the nav's
            // ordering so both agree on which decision is the current one.
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        });

        return row ? toDomain(row) : null;
    },

    // Re-points a decision onto another procedure — the move apply-back performs,
    // so the signed decision joins the original's permanent history instead of
    // being deleted with the amendment. A move, not a copy; the generated and
    // signed documents ride along, scoped by the unchanged decision id.
    async reassignToProcedure(id: string, procedureId: string): Promise<void> {
        await getDatabaseClient().amendmentDecision.update({
            data: {
                procedureId,
            } satisfies Prisma.AmendmentDecisionUncheckedUpdateInput,
            where: { id },
        });
    },

    // Removes the decision aggregate (its document links first, then the
    // decision itself) so the amendment procedure row it references
    // (onDelete: Restrict) can be deleted, and so the blobs both referenced can
    // then be deleted too. Callers run this inside the discard transaction and
    // reclaim those blobs afterwards.
    async deleteById(amendmentDecisionId: string): Promise<void> {
        const client = getDatabaseClient();

        await client.amendmentDecisionDocument.deleteMany({
            where: { amendmentDecisionId },
        });
        await client.amendmentDecision.delete({
            where: { id: amendmentDecisionId },
        });
    },
};
