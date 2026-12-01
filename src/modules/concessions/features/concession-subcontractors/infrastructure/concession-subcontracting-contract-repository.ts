import "server-only";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ConcessionSubcontractingContract } from "../domain/concession-subcontracting-contract";
import type { ConcessionSubcontractingContractStatus } from "../domain/concession-subcontracting-contract-status";

type ConcessionSubcontractingContractRow =
    Prisma.ConcessionSubcontractingContractGetPayload<{
        include: {
            activities: { select: { activityId: true } };
        };
    }>;

function toDomain(
    row: ConcessionSubcontractingContractRow,
): ConcessionSubcontractingContract {
    return new ConcessionSubcontractingContract({
        ...row,
        status: row.status as ConcessionSubcontractingContractStatus,
        activityIds: row.activities.map((activity) => activity.activityId),
    });
}

function diffIds(
    existingIds: readonly string[],
    targetIds: readonly string[],
): { readonly toAdd: readonly string[]; readonly toRemove: readonly string[] } {
    const targetIdSet = new Set(targetIds);
    const existingIdSet = new Set(existingIds);

    return {
        toAdd: targetIds.filter((id) => !existingIdSet.has(id)),
        toRemove: existingIds.filter((id) => !targetIdSet.has(id)),
    };
}

export const concessionSubcontractingContractRepository = {
    async create(contract: ConcessionSubcontractingContract): Promise<void> {
        const client = getDatabaseClient();

        await client.concessionSubcontractingContract.create({
            data: {
                id: contract.id,
                concessionId: contract.concessionId,
                status: contract.status,
                contractNumber: contract.contractNumber,
                signedDate: contract.signedDate,
                providedToConcedentDate: contract.providedToConcedentDate,
                effectiveDate: contract.effectiveDate,
                termInMonths: contract.termInMonths,
                subcontractorName: contract.subcontractorName,
                subcontractorCountryCode: contract.subcontractorCountryCode,
                subcontractorRegister: contract.subcontractorRegister,
                subcontractorRegistrationNumber:
                    contract.subcontractorRegistrationNumber,
                subcontractorNamedInApplication:
                    contract.subcontractorNamedInApplication,
            } satisfies OmitAuditFields<Prisma.ConcessionSubcontractingContractUncheckedCreateInput> as Prisma.ConcessionSubcontractingContractUncheckedCreateInput,
        });

        for (const activityId of contract.activityIds) {
            await client.concessionSubcontractingContractActivity.create({
                data: { id: createUuid(), contractId: contract.id, activityId },
            });
        }
    },

    async update(contract: ConcessionSubcontractingContract): Promise<void> {
        const client = getDatabaseClient();

        await client.concessionSubcontractingContract.update({
            data: {
                status: contract.status,
                contractNumber: contract.contractNumber,
                signedDate: contract.signedDate,
                providedToConcedentDate: contract.providedToConcedentDate,
                effectiveDate: contract.effectiveDate,
                termInMonths: contract.termInMonths,
                subcontractorName: contract.subcontractorName,
                subcontractorCountryCode: contract.subcontractorCountryCode,
                subcontractorRegister: contract.subcontractorRegister,
                subcontractorRegistrationNumber:
                    contract.subcontractorRegistrationNumber,
                subcontractorNamedInApplication:
                    contract.subcontractorNamedInApplication,
            },
            where: { id: contract.id },
        });

        const existingActivities =
            await client.concessionSubcontractingContractActivity.findMany({
                where: { contractId: contract.id },
            });

        const activityDiff = diffIds(
            existingActivities.map((row) => row.activityId),
            contract.activityIds,
        );
        for (const row of existingActivities) {
            if (activityDiff.toRemove.includes(row.activityId)) {
                await client.concessionSubcontractingContractActivity.delete({
                    where: { id: row.id },
                });
            }
        }
        for (const activityId of activityDiff.toAdd) {
            await client.concessionSubcontractingContractActivity.create({
                data: { id: createUuid(), contractId: contract.id, activityId },
            });
        }
    },

    async deleteAllByConcessionId(concessionId: string): Promise<void> {
        const client = getDatabaseClient();

        await client.concessionSubcontractingContractActivity.deleteMany({
            where: { contract: { concessionId } },
        });
        await client.concessionSubcontractingContract.deleteMany({
            where: { concessionId },
        });
    },

    async findById(
        id: string,
    ): Promise<ConcessionSubcontractingContract | null> {
        const row =
            await getDatabaseClient().concessionSubcontractingContract.findUnique(
                {
                    where: { id },
                    include: {
                        activities: { select: { activityId: true } },
                    },
                },
            );

        return row ? toDomain(row) : null;
    },

    async findAllByConcessionId(
        concessionId: string,
    ): Promise<ConcessionSubcontractingContract[]> {
        const rows =
            await getDatabaseClient().concessionSubcontractingContract.findMany(
                {
                    where: { concessionId },
                    orderBy: { createdAt: "asc" },
                    include: {
                        activities: { select: { activityId: true } },
                    },
                },
            );

        return rows.map(toDomain);
    },
};
