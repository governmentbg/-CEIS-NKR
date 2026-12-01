import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import type { ConcessionTerminationBreachingParty } from "../domain/concession-termination-breaching-party";
import { ConcessionTerminationInfo } from "../domain/concession-termination-info";
import type { ConcessionTerminationInfoStatus } from "../domain/concession-termination-info-status";
import type { ConcessionTerminationLegalBasis } from "../domain/concession-termination-legal-basis";
import type { TerminationInfoLaw } from "../domain/termination-info-law";

type ConcessionTerminationInfoRow = Prisma.ConcessionTerminationInfoGetPayload<
    NonNullable<unknown>
>;

function toDomain(
    row: ConcessionTerminationInfoRow,
): ConcessionTerminationInfo {
    return new ConcessionTerminationInfo({
        ...row,
        law: row.law as TerminationInfoLaw,
        status: row.status as ConcessionTerminationInfoStatus,
        legalBasis: row.legalBasis as ConcessionTerminationLegalBasis | null,
        breachingParty:
            row.breachingParty as ConcessionTerminationBreachingParty | null,
    });
}

type ConcessionTerminationInfoWriteData = Omit<
    OmitAuditFields<Prisma.ConcessionTerminationInfoUncheckedCreateInput>,
    "id" | "concessionId" | "law"
>;

function toWriteData(
    terminationInfo: ConcessionTerminationInfo,
): ConcessionTerminationInfoWriteData {
    return {
        status: terminationInfo.status,
        depositName: terminationInfo.depositName,
        depositSections: terminationInfo.depositSections,
        resourceType: terminationInfo.resourceType,
        terminationDate: terminationInfo.terminationDate,
        legalBasis: terminationInfo.legalBasis,
        otherContractualBasis: terminationInfo.otherContractualBasis,
        additionalInformation: terminationInfo.additionalInformation,
        signatoryName: terminationInfo.signatoryName,
        actName: terminationInfo.actName,
        actNumber: terminationInfo.actNumber,
        actDate: terminationInfo.actDate,
        stateEnterpriseOtherCondition:
            terminationInfo.stateEnterpriseOtherCondition,
        otherBasis: terminationInfo.otherBasis,
        objectAcceptanceDate: terminationInfo.objectAcceptanceDate,
        handoverProtocolNumber: terminationInfo.handoverProtocolNumber,
        handoverProtocolDate: terminationInfo.handoverProtocolDate,
        breachingParty: terminationInfo.breachingParty,
        otherLegalBasis: terminationInfo.otherLegalBasis,
        signedDocumentId: terminationInfo.signedDocumentId,
        publishedAt: terminationInfo.publishedAt,
    };
}

export const concessionTerminationInfoRepository = {
    async create(terminationInfo: ConcessionTerminationInfo): Promise<void> {
        await getDatabaseClient().concessionTerminationInfo.create({
            data: {
                id: terminationInfo.id,
                concessionId: terminationInfo.concessionId,
                law: terminationInfo.law,
                ...toWriteData(terminationInfo),
            } satisfies OmitAuditFields<Prisma.ConcessionTerminationInfoUncheckedCreateInput> as Prisma.ConcessionTerminationInfoUncheckedCreateInput,
        });
    },

    // The loaded updatedAt is the concurrency token: a row changed since it was
    // read is left untouched and null is returned instead.
    async updateIfUnchanged(
        terminationInfo: ConcessionTerminationInfo,
    ): Promise<ConcessionTerminationInfo | null> {
        if (!terminationInfo.updatedAt) {
            throw new Error(
                "An optimistic termination information update requires an entity loaded from the database.",
            );
        }

        try {
            const row =
                await getDatabaseClient().concessionTerminationInfo.update({
                    data: toWriteData(terminationInfo),
                    where: {
                        id: terminationInfo.id,
                        updatedAt: terminationInfo.updatedAt,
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

    async findById(id: string): Promise<ConcessionTerminationInfo | null> {
        const row =
            await getDatabaseClient().concessionTerminationInfo.findUnique({
                where: { id },
            });

        return row ? toDomain(row) : null;
    },

    async findByConcessionId(
        concessionId: string,
    ): Promise<ConcessionTerminationInfo | null> {
        const row =
            await getDatabaseClient().concessionTerminationInfo.findUnique({
                where: { concessionId },
            });

        return row ? toDomain(row) : null;
    },

    // Only meaningful inside a transaction, which holds the lock until the
    // commit.
    async findByIdForUpdate(
        id: string,
    ): Promise<ConcessionTerminationInfo | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "concession_termination_info"
            WHERE "id" = ${id}::uuid FOR UPDATE
        `;

        return rows.length === 0 ? null : this.findById(id);
    },

    async deleteWithDocuments(id: string): Promise<void> {
        await getDatabaseClient().concessionTerminationInfoDocument.deleteMany({
            where: { concessionTerminationInfoId: id },
        });
        await getDatabaseClient().concessionTerminationInfo.delete({
            where: { id },
        });
    },
};
