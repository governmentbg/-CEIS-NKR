import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import {
    type AwardedParticipant,
    type AwardedParticipantGroupMember,
    ConcessionaireSelectionDecision,
    deletableConcessionaireSelectionDecisionStatuses,
} from "../domain/concessionaire-selection-decision";
import type { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";
import type { ConcessionaireSelectionDecisionStatus } from "../domain/concessionaire-selection-decision-status";
import type { ContractSigningSubject } from "../domain/contract-signing-subject";
import type { SecondRankAwardReason } from "../domain/second-rank-award-reason";

type ConcessionaireSelectionDecisionRow =
    Prisma.ConcessionaireSelectionDecisionGetPayload<NonNullable<unknown>>;

function toAwardedParticipant(
    row: ConcessionaireSelectionDecisionRow,
): AwardedParticipant | null {
    if (
        row.awardedParticipantName === null ||
        row.awardedParticipantRegistrationData === null ||
        row.awardedParticipantNationality === null ||
        row.awardedParticipantIsGroup === null
    ) {
        return null;
    }

    return {
        name: row.awardedParticipantName,
        registrationData: row.awardedParticipantRegistrationData,
        nationality: row.awardedParticipantNationality,
        isGroup: row.awardedParticipantIsGroup,
        groupMembers:
            (row.awardedParticipantGroupMembers as
                | AwardedParticipantGroupMember[]
                | null) ?? [],
        groupRepresentative: row.awardedParticipantGroupRepresentative,
    };
}

function toDomain(
    row: ConcessionaireSelectionDecisionRow,
): ConcessionaireSelectionDecision {
    return new ConcessionaireSelectionDecision({
        ...row,
        kind: row.kind as ConcessionaireSelectionDecisionKind,
        status: row.status as ConcessionaireSelectionDecisionStatus,
        contractSigningSubject:
            row.contractSigningSubject as ContractSigningSubject | null,
        secondRankAwardReason:
            row.secondRankAwardReason as SecondRankAwardReason | null,
        concessionValue: row.concessionValue?.toNumber() ?? null,
        awardedParticipant: toAwardedParticipant(row),
    });
}

// The kind is fixed when the decision is created, so it is written with the
// identity columns rather than on every update.
type ConcessionaireSelectionDecisionWriteData = Omit<
    OmitAuditFields<Prisma.ConcessionaireSelectionDecisionUncheckedCreateInput>,
    "id" | "procedureId" | "kind"
>;

function toWriteData(
    decision: ConcessionaireSelectionDecision,
): ConcessionaireSelectionDecisionWriteData {
    const awardedParticipant = decision.awardedParticipant;

    return {
        status: decision.status,
        additionalLegalBasis: decision.additionalLegalBasis,
        commissionProtocolNumber: decision.commissionProtocolNumber,
        commissionProtocolDate: decision.commissionProtocolDate,
        commissionAppointmentAct: decision.commissionAppointmentAct,
        otherFactualCircumstances: decision.otherFactualCircumstances,
        awardedParticipantName: awardedParticipant?.name ?? null,
        awardedParticipantRegistrationData:
            awardedParticipant?.registrationData ?? null,
        awardedParticipantNationality: awardedParticipant?.nationality ?? null,
        awardedParticipantIsGroup: awardedParticipant?.isGroup ?? null,
        awardedParticipantGroupMembers: (awardedParticipant?.groupMembers ??
            []) as unknown as Prisma.InputJsonValue,
        awardedParticipantGroupRepresentative:
            awardedParticipant?.groupRepresentative ?? null,
        technicalFunctionalRequirements:
            decision.technicalFunctionalRequirements,
        concessionValue: decision.concessionValue,
        otherFinancialEconomicRequirements:
            decision.otherFinancialEconomicRequirements,
        legalRequirements: decision.legalRequirements,
        secondRankAwardReason: decision.secondRankAwardReason,
        improvementConditionRequired: decision.improvementConditionRequired,
        improvementConditions: decision.improvementConditions,
        contractSigningSubject: decision.contractSigningSubject,
        contractSigningTermDays: decision.contractSigningTermDays,
        additionalDispositiveItems: decision.additionalDispositiveItems,
        motives: decision.motives,
        signatoryName: decision.signatoryName,
        signedDocumentId: decision.signedDocumentId,
        decisionNumber: decision.decisionNumber,
        decisionDate: decision.decisionDate,
    };
}

export const concessionaireSelectionDecisionRepository = {
    async create(
        decision: ConcessionaireSelectionDecision,
    ): Promise<ConcessionaireSelectionDecision> {
        const row =
            await getDatabaseClient().concessionaireSelectionDecision.create({
                data: {
                    id: decision.id,
                    procedureId: decision.procedureId,
                    kind: decision.kind,
                    ...toWriteData(decision),
                } satisfies OmitAuditFields<Prisma.ConcessionaireSelectionDecisionUncheckedCreateInput> as Prisma.ConcessionaireSelectionDecisionUncheckedCreateInput,
            });

        return toDomain(row);
    },

    async update(
        decision: ConcessionaireSelectionDecision,
    ): Promise<ConcessionaireSelectionDecision> {
        const row =
            await getDatabaseClient().concessionaireSelectionDecision.update({
                data: toWriteData(decision),
                where: { id: decision.id },
            });

        return toDomain(row);
    },

    // Optimistic write for the signing flow, which reads the decision outside a
    // lock: the loaded updatedAt is the concurrency token, so a decision changed
    // since it was read is left untouched and null is returned instead.
    async updateIfUnchanged(
        decision: ConcessionaireSelectionDecision,
    ): Promise<ConcessionaireSelectionDecision | null> {
        if (!decision.updatedAt) {
            throw new Error(
                "An optimistic concessionaire selection decision update requires an entity loaded from the database.",
            );
        }

        try {
            const row =
                await getDatabaseClient().concessionaireSelectionDecision.update(
                    {
                        data: toWriteData(decision),
                        where: {
                            id: decision.id,
                            updatedAt: decision.updatedAt,
                        },
                    },
                );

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

    async findById(
        id: string,
    ): Promise<ConcessionaireSelectionDecision | null> {
        const row =
            await getDatabaseClient().concessionaireSelectionDecision.findUnique(
                { where: { id } },
            );

        return row ? toDomain(row) : null;
    },

    async findByProcedureIdAndKind(
        procedureId: string,
        kind: ConcessionaireSelectionDecisionKind,
    ): Promise<ConcessionaireSelectionDecision | null> {
        const row =
            await getDatabaseClient().concessionaireSelectionDecision.findUnique(
                { where: { procedureId_kind: { procedureId, kind } } },
            );

        return row ? toDomain(row) : null;
    },

    // Ordered by kind, which the enum declares first-ranked before
    // second-ranked, so the navigation and the decisions list read in the order
    // the decisions were issued.
    async findAllByProcedureId(
        procedureId: string,
    ): Promise<readonly ConcessionaireSelectionDecision[]> {
        const rows =
            await getDatabaseClient().concessionaireSelectionDecision.findMany({
                where: { procedureId },
                orderBy: { kind: "asc" },
            });

        return rows.map(toDomain);
    },

    // Re-checks the status inside the delete predicate, so losing the race
    // against a concurrent sign leaves the caller's transaction with nothing to
    // undo.
    async deleteByIdIfDeletable(id: string): Promise<boolean> {
        const deletableDecision = {
            id,
            status: {
                in: [...deletableConcessionaireSelectionDecisionStatuses],
            },
        } satisfies Prisma.ConcessionaireSelectionDecisionWhereInput;

        await getDatabaseClient().concessionaireSelectionDecisionDocument.deleteMany(
            { where: { concessionaireSelectionDecision: deletableDecision } },
        );
        const { count } =
            await getDatabaseClient().concessionaireSelectionDecision.deleteMany(
                { where: deletableDecision },
            );

        return count > 0;
    },
};
