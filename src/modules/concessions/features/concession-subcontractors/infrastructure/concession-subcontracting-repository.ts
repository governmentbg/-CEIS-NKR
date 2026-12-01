import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { ConcessionSubcontracting } from "../domain/concession-subcontracting";

type ConcessionSubcontractingRow = Prisma.ConcessionSubcontractingGetPayload<{
    include: { activities: true };
}>;

function toDomain(row: ConcessionSubcontractingRow): ConcessionSubcontracting {
    return new ConcessionSubcontracting({
        ...row,
        subcontractedSharePercentage:
            row.subcontractedSharePercentage?.toNumber() ?? null,
        activities: row.activities,
    });
}

// A contract is published with the values of the activities it selects, so
// renaming or removing one changes the contract's public record
// without writing to the contract. Touching the contract keeps its `updatedAt`,
// which the concession-changes digest reads, and its audit trail honest. It
// must run before the join rows are deleted, while they still name the
// contracts.
async function touchContractsSelecting(
    activityIds: readonly string[],
): Promise<void> {
    if (activityIds.length === 0) {
        return;
    }

    await getDatabaseClient().concessionSubcontractingContract.updateMany({
        where: {
            activities: { some: { activityId: { in: [...activityIds] } } },
        },
        data: { updatedAt: new Date() },
    });
}

export const concessionSubcontractingRepository = {
    async save(
        concessionSubcontracting: ConcessionSubcontracting,
    ): Promise<void> {
        const client = getDatabaseClient();

        if (!concessionSubcontracting.isPersisted) {
            await client.concessionSubcontracting.create({
                data: {
                    id: concessionSubcontracting.id,
                    concessionId: concessionSubcontracting.concessionId,
                    conditionsOnSubcontracting:
                        concessionSubcontracting.conditionsOnSubcontracting,
                    participantDeclaredSubcontractorsInApplication:
                        concessionSubcontracting.participantDeclaredSubcontractorsInApplication,
                    applicationSpecifiesNamedSubcontractors:
                        concessionSubcontracting.applicationSpecifiesNamedSubcontractors,
                    subcontractedSharePercentage:
                        concessionSubcontracting.subcontractedSharePercentage,
                } satisfies OmitAuditFields<Prisma.ConcessionSubcontractingUncheckedCreateInput> as Prisma.ConcessionSubcontractingUncheckedCreateInput,
            });
        } else if (concessionSubcontracting.hasPendingRootChanges) {
            await client.concessionSubcontracting.update({
                data: {
                    conditionsOnSubcontracting:
                        concessionSubcontracting.conditionsOnSubcontracting,
                    participantDeclaredSubcontractorsInApplication:
                        concessionSubcontracting.participantDeclaredSubcontractorsInApplication,
                    applicationSpecifiesNamedSubcontractors:
                        concessionSubcontracting.applicationSpecifiesNamedSubcontractors,
                    subcontractedSharePercentage:
                        concessionSubcontracting.subcontractedSharePercentage,
                },
                where: { id: concessionSubcontracting.id },
            });
        }

        await touchContractsSelecting([
            ...concessionSubcontracting.removedActivityIds,
            ...concessionSubcontracting.updatedActivities.map(
                (activity) => activity.id,
            ),
        ]);

        // Removals before insertions/updates, mirroring the concession-document
        // repository's ordering discipline, even though nothing here has a
        // partial unique index to protect: it keeps the write order predictable.
        if (concessionSubcontracting.removedActivityIds.length > 0) {
            await client.concessionSubcontractingContractActivity.deleteMany({
                where: {
                    activityId: {
                        in: [...concessionSubcontracting.removedActivityIds],
                    },
                },
            });
        }
        for (const activityId of concessionSubcontracting.removedActivityIds) {
            await client.concessionSubcontractingActivity.delete({
                where: { id: activityId },
            });
        }
        for (const activity of concessionSubcontracting.updatedActivities) {
            await client.concessionSubcontractingActivity.update({
                data: { value: activity.value },
                where: { id: activity.id },
            });
        }
        for (const activity of concessionSubcontracting.addedActivities) {
            await client.concessionSubcontractingActivity.create({
                data: {
                    id: activity.id,
                    concessionSubcontractingId:
                        activity.concessionSubcontractingId,
                    value: activity.value,
                } satisfies OmitAuditFields<Prisma.ConcessionSubcontractingActivityUncheckedCreateInput> as Prisma.ConcessionSubcontractingActivityUncheckedCreateInput,
            });
        }

        concessionSubcontracting.markPersisted();
    },

    async deleteByConcessionId(concessionId: string): Promise<void> {
        const client = getDatabaseClient();

        await client.concessionSubcontractingActivity.deleteMany({
            where: { concessionSubcontracting: { concessionId } },
        });
        await client.concessionSubcontracting.deleteMany({
            where: { concessionId },
        });
    },

    async findByConcessionId(
        concessionId: string,
    ): Promise<ConcessionSubcontracting | null> {
        const row =
            await getDatabaseClient().concessionSubcontracting.findUnique({
                where: { concessionId },
                include: {
                    activities: {
                        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
                    },
                },
            });

        return row ? toDomain(row) : null;
    },
};
