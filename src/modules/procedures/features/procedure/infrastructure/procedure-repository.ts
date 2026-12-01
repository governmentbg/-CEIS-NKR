import "server-only";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    getDatabaseClient,
    isRecordNotFoundError,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import type {
    AwardCriterion,
    ProcedureBusinessActivity,
} from "../domain/procedure";
import { Procedure } from "../domain/procedure";
import { ProcedureStatus } from "../domain/procedure-status";

const procedureInclude = {
    amendmentOf: { select: { submissionDeadline: true } },
    jointConcedents: {
        select: { organizationId: true, concedentName: true },
        orderBy: { position: "asc" },
    },
} satisfies Prisma.ProcedureInclude;

type ProcedureRow = Prisma.ProcedureGetPayload<{
    include: typeof procedureInclude;
}>;

function toDomain({
    amendmentOf,
    jointConcedents,
    ...row
}: ProcedureRow): Procedure {
    return new Procedure({
        ...row,
        jointConcedents,
        originalSubmissionDeadline: amendmentOf?.submissionDeadline ?? null,
        estimatedValueEur: row.estimatedValueEur?.toNumber() ?? null,
        estimatedValueBgn: row.estimatedValueBgn?.toNumber() ?? null,
        awardCriteria: row.awardCriteria as AwardCriterion[] | null,
        businessActivities:
            (row.businessActivities as ProcedureBusinessActivity[] | null) ??
            [],
    });
}

function toCollectionInput(
    rows: readonly object[],
): Prisma.InputJsonValue | typeof Prisma.DbNull {
    return rows.length > 0
        ? (rows as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull;
}

async function findProcedureById(id: string): Promise<Procedure | null> {
    const row = await getDatabaseClient().procedure.findUnique({
        where: { id },
        include: procedureInclude,
    });

    return row ? toDomain(row) : null;
}

async function updateJointConcedentNames(procedure: Procedure): Promise<void> {
    for (const { organizationId, concedentName } of procedure.jointConcedents) {
        await getDatabaseClient().procedureJointConcedent.update({
            where: {
                procedureId_organizationId: {
                    procedureId: procedure.id,
                    organizationId,
                },
            },
            data: { concedentName },
        });
    }
}

function toUpdateData(
    procedure: Procedure,
): Prisma.ProcedureUncheckedUpdateInput {
    return {
        status: procedure.status,
        deletedAt: procedure.deletedAt,
        basicDataEnrichedAt: procedure.basicDataEnrichedAt,
        concessionName: procedure.concessionName,
        concedentName: procedure.concedentName,
        concessionSubjectType: procedure.concessionSubjectType,
        constructionSubTypes: procedure.constructionSubTypes,
        servicesSubTypes: procedure.servicesSubTypes,
        isSectorActivity: procedure.isSectorActivity,
        isReservedConcession: procedure.isReservedConcession,
        subjectShortDescription: procedure.subjectShortDescription,
        cpvMain: procedure.cpvMain,
        cpvAdditional: procedure.cpvAdditional,
        businessActivities: toCollectionInput(procedure.businessActivities),
        objectSettlement: procedure.objectSettlement,
        objectMunicipality: procedure.objectMunicipality,
        objectNutsCode: procedure.objectNutsCode,
        objectShortDescription: procedure.objectShortDescription,
        concessionTerritory: procedure.concessionTerritory,
        hasAccessories: procedure.hasAccessories,
        accessoriesDescription: procedure.accessoriesDescription,
        geoLat: procedure.geoLat,
        geoLng: procedure.geoLng,
        estimatedValueEur: procedure.estimatedValueEur,
        maxDurationMonths: procedure.maxDurationMonths,
        durationCanChangeByOffer: procedure.durationCanChangeByOffer,
        procedureType: procedure.procedureType,
        submissionDeadline: procedure.submissionDeadline,
        awardCriteria:
            procedure.awardCriteria !== null
                ? (procedure.awardCriteria as unknown as Prisma.InputJsonValue)
                : Prisma.DbNull,
        euFunded: procedure.euFunded,
        euProjectInfo: procedure.euProjectInfo,
        batchId: procedure.batchId,
        finishedAt: procedure.finishedAt,
        suspendedAt: procedure.suspendedAt,
        resumptionAt: procedure.resumptionAt,
    };
}

export const procedureRepository = {
    async create(procedure: Procedure): Promise<Procedure> {
        const row = await getDatabaseClient().procedure.create({
            data: {
                id: procedure.id,
                concedentOrganizationId: procedure.concedentOrganizationId,
                status: procedure.status,
                concessionName: procedure.concessionName,
                concedentName: procedure.concedentName,
                isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
                isMigrated: procedure.isMigrated,
                basicDataEnrichedAt: procedure.basicDataEnrichedAt,
                legacyOjsNumber: procedure.legacyOjsNumber,
                concessionSubjectType: procedure.concessionSubjectType,
                constructionSubTypes: procedure.constructionSubTypes,
                servicesSubTypes: procedure.servicesSubTypes,
                isSectorActivity: procedure.isSectorActivity,
                isReservedConcession: procedure.isReservedConcession,
                subjectShortDescription: procedure.subjectShortDescription,
                cpvMain: procedure.cpvMain,
                cpvAdditional: procedure.cpvAdditional,
                businessActivities: toCollectionInput(
                    procedure.businessActivities,
                ),
                objectSettlement: procedure.objectSettlement,
                objectMunicipality: procedure.objectMunicipality,
                objectNutsCode: procedure.objectNutsCode,
                objectShortDescription: procedure.objectShortDescription,
                concessionTerritory: procedure.concessionTerritory,
                hasAccessories: procedure.hasAccessories,
                accessoriesDescription: procedure.accessoriesDescription,
                geoLat: procedure.geoLat,
                geoLng: procedure.geoLng,
                estimatedValueEur: procedure.estimatedValueEur,
                maxDurationMonths: procedure.maxDurationMonths,
                durationCanChangeByOffer: procedure.durationCanChangeByOffer,
                procedureType: procedure.procedureType,
                submissionDeadline: procedure.submissionDeadline,
                awardCriteria:
                    procedure.awardCriteria !== null
                        ? (procedure.awardCriteria as unknown as Prisma.InputJsonValue)
                        : Prisma.DbNull,
                euFunded: procedure.euFunded,
                euProjectInfo: procedure.euProjectInfo,
                batchId: procedure.batchId,
                amendmentOfProcedureId: procedure.amendmentOfProcedureId,
                repeatOfProcedureId: procedure.repeatOfProcedureId,
                finishedAt: procedure.finishedAt,
                suspendedAt: procedure.suspendedAt,
                resumptionAt: procedure.resumptionAt,
            } satisfies OmitAuditFields<Prisma.ProcedureUncheckedCreateInput> as Prisma.ProcedureUncheckedCreateInput,
            include: procedureInclude,
        });

        if (procedure.isJointProcedure) {
            await getDatabaseClient().procedureJointConcedent.createMany({
                data: procedure.jointConcedents.map(
                    ({ organizationId, concedentName }, position) => ({
                        id: createUuid(),
                        procedureId: procedure.id,
                        organizationId,
                        concedentName,
                        position,
                    }),
                ),
            });
        }

        return toDomain({
            ...row,
            jointConcedents: [...procedure.jointConcedents],
        });
    },

    async update(procedure: Procedure): Promise<Procedure> {
        await updateJointConcedentNames(procedure);
        const row = await getDatabaseClient().procedure.update({
            data: toUpdateData(procedure),
            where: { id: procedure.id },
            include: procedureInclude,
        });

        return toDomain(row);
    },

    // Compare-and-set on the state the entity was loaded with, so two
    // concurrent transitions cannot both win.
    async updateIfUnchanged(
        procedure: Procedure,
        expected: { readonly status: Procedure["status"] },
    ): Promise<boolean> {
        try {
            await getDatabaseClient().procedure.update({
                data: toUpdateData(procedure),
                where: { id: procedure.id, ...expected },
            });
            await updateJointConcedentNames(procedure);

            return true;
        } catch (error) {
            if (isRecordNotFoundError(error)) {
                return false;
            }

            throw error;
        }
    },

    async findById(id: string): Promise<Procedure | null> {
        return findProcedureById(id);
    },

    // Takes the procedure row's lock before reading it, so a caller whose
    // decision depends on the state it just read — the opening that opens a
    // registry file only when the procedure has none yet — cannot
    // have that state moved under it by a concurrent one. Only meaningful inside
    // a transaction, which is what holds the lock until the commit.
    async findByIdForUpdate(id: string): Promise<Procedure | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "procedure" WHERE "id" = ${id}::uuid FOR UPDATE
        `;

        return rows.length > 0 ? findProcedureById(id) : null;
    },

    // The one amendment of the given original, if any. The `@unique` self-FK
    // makes this a single-row lookup and backs the one-amendment-per-procedure
    // rule the create use case pre-checks.
    async findAmendmentByOriginalId(
        originalProcedureId: string,
    ): Promise<Procedure | null> {
        const row = await getDatabaseClient().procedure.findUnique({
            where: { amendmentOfProcedureId: originalProcedureId },
            include: procedureInclude,
        });

        return row ? toDomain(row) : null;
    },

    // Deletes an amendment copy. The self-FK filter makes deleting an original
    // impossible through this repository — Prisma raises a not-found error rather
    // than removing the row — so a published procedure can never be discarded,
    // whatever the caller passes.
    async deleteAmendment(id: string): Promise<void> {
        const amendmentFilter = {
            id,
            NOT: { amendmentOfProcedureId: null },
        } satisfies Prisma.ProcedureWhereInput;

        await getDatabaseClient().procedureJointConcedent.deleteMany({
            where: { procedure: amendmentFilter },
        });
        await getDatabaseClient().procedure.delete({ where: amendmentFilter });
    },

    // Every soft-deleted row old enough for the daily hard-delete sweep to
    // purge for good.
    async findDeletedBefore(cutoff: Date): Promise<Procedure[]> {
        const rows = await getDatabaseClient().procedure.findMany({
            where: {
                status: ProcedureStatus.Deleted,
                deletedAt: { lte: cutoff },
            },
            include: procedureInclude,
        });

        return rows.map(toDomain);
    },

    // Hard-deletes a row only if it is still Deleted at this exact moment, so a
    // row a caller somehow restored between the sweep's query and this call
    // survives. The status filter makes purging anything else impossible
    // through this method, mirroring deleteAmendment's self-FK filter above.
    async hardDeleteIfDeleted(id: string): Promise<boolean> {
        const deletedFilter = {
            id,
            status: ProcedureStatus.Deleted,
        } satisfies Prisma.ProcedureWhereInput;

        try {
            await getDatabaseClient().procedureJointConcedent.deleteMany({
                where: { procedure: deletedFilter },
            });
            await getDatabaseClient().procedure.delete({
                where: deletedFilter,
            });

            return true;
        } catch (error) {
            if (isRecordNotFoundError(error)) {
                return false;
            }

            throw error;
        }
    },
};
