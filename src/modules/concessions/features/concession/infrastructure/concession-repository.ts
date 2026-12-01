import "server-only";

import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    getDatabaseClient,
    isRecordNotFoundError,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import {
    Concession,
    type ConcessionaireGroupMember,
    type ConcessionEconomicActivity,
    type ConcessionPlaceOfPerformance,
    type ConcessionService,
} from "../domain/concession";
import { ConcessionStatus } from "../domain/concession-status";
import type { ConcessionSubjectType } from "../domain/concession-subject-type";

const concessionInclude = {
    jointConcedents: {
        select: { organizationId: true, concedentName: true },
        orderBy: { position: "asc" },
    },
} satisfies Prisma.ConcessionInclude;

type ConcessionRow = Prisma.ConcessionGetPayload<{
    include: typeof concessionInclude;
}>;

// The Prisma enum is ConcessionSubjectKind only because ConcessionSubjectType is
// already taken schema-wide by the procedures module; the two carry identical
// string values, so the mapping is by value.
function toDomain({ jointConcedents, ...row }: ConcessionRow): Concession {
    return new Concession({
        ...row,
        jointConcedents,
        law: row.law as ConcessionLaw,
        origin: row.origin as ConcessionOrigin,
        status: row.status as ConcessionStatus,
        concessionSubjectType:
            row.concessionSubjectType as ConcessionSubjectType | null,
        contractValueEur: row.contractValueEur?.toNumber() ?? null,
        contractValueBgn: row.contractValueBgn?.toNumber() ?? null,
        estimatedValueEur: row.estimatedValueEur?.toNumber() ?? null,
        estimatedValueBgn: row.estimatedValueBgn?.toNumber() ?? null,
        investmentProgramAmountEur:
            row.investmentProgramAmountEur?.toNumber() ?? null,
        investmentProgramAmountBgn:
            row.investmentProgramAmountBgn?.toNumber() ?? null,
        minimumConcessionRemunerationEur:
            row.minimumConcessionRemunerationEur?.toNumber() ?? null,
        minimumConcessionRemunerationBgn:
            row.minimumConcessionRemunerationBgn?.toNumber() ?? null,
        concessionPaymentsEur: row.concessionPaymentsEur?.toNumber() ?? null,
        concessionPaymentsBgn: row.concessionPaymentsBgn?.toNumber() ?? null,
        concessionaireGroupMembers: row.concessionaireGroupMembers as
            | ConcessionaireGroupMember[]
            | null,
        placesOfPerformance:
            (row.placesOfPerformance as
                | ConcessionPlaceOfPerformance[]
                | null) ?? [],
        services: (row.services as ConcessionService[] | null) ?? [],
        economicActivities:
            (row.economicActivities as ConcessionEconomicActivity[] | null) ??
            [],
    });
}

async function findConcessionById(id: string): Promise<Concession | null> {
    const row = await getDatabaseClient().concession.findUnique({
        where: { id },
        include: concessionInclude,
    });

    return row ? toDomain(row) : null;
}

async function updateJointConcedentNames(
    concession: Concession,
): Promise<void> {
    for (const {
        organizationId,
        concedentName,
    } of concession.jointConcedents) {
        await getDatabaseClient().concessionJointConcedent.update({
            where: {
                concessionId_organizationId: {
                    concessionId: concession.id,
                    organizationId,
                },
            },
            data: { concedentName },
        });
    }
}

function toGroupMembersInput(
    concession: Concession,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
    const groupMembers = concession.concessionaireGroupMembers;

    return groupMembers !== null
        ? (groupMembers as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull;
}

// An empty keyed collection is stored as SQL NULL rather than `[]`, so "no rows"
// has one representation in the column and a reader cannot distinguish an empty
// array from an absent one. The entity normalizes both back to `[]`.
function toCollectionInput(
    rows: readonly object[],
): Prisma.InputJsonValue | typeof Prisma.DbNull {
    return rows.length > 0
        ? (rows as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull;
}

// Only the columns a concession's lifecycle may still move. Law, origin,
// threshold, the joint pairing and the amendment self-reference are fixed at
// creation and deliberately absent. The subject and its sub-types are written
// because a concession that chooses its subject sets them in its basic data;
// the entity refuses a change for every other one, so for those the write
// repeats the stored value.
function toUpdateData(
    concession: Concession,
): Prisma.ConcessionUncheckedUpdateInput {
    return {
        status: concession.status,
        deletedAt: concession.deletedAt,
        basicDataEnrichedAt: concession.basicDataEnrichedAt,
        publicationNumber: concession.publicationNumber,
        concessionName: concession.concessionName,
        concedentName: concession.concedentName,
        concessionSubjectType: concession.concessionSubjectType,
        constructionSubTypes: concession.constructionSubTypes,
        servicesSubTypes: concession.servicesSubTypes,
        subjectShortDescription: concession.subjectShortDescription,
        objectShortDescription: concession.objectShortDescription,
        concessionTerritory: concession.concessionTerritory,
        placesOfPerformance: toCollectionInput(concession.placesOfPerformance),
        geoLat: concession.geoLat,
        geoLng: concession.geoLng,
        awardDecisionNumber: concession.awardDecisionNumber,
        awardDecisionDate: concession.awardDecisionDate,
        awardedParticipantRank: concession.awardedParticipantRank,
        awardedParticipantRankOtherExplanation:
            concession.awardedParticipantRankOtherExplanation,
        mainCpvCode: concession.mainCpvCode,
        additionalCpvCodes: [...concession.additionalCpvCodes],
        estimatedValueEur: concession.estimatedValueEur,
        worksVolume: concession.worksVolume,
        services: toCollectionInput(concession.services),
        economicActivities: toCollectionInput(concession.economicActivities),
        investmentProgramAmountEur: concession.investmentProgramAmountEur,
        minimumConcessionRemunerationEur:
            concession.minimumConcessionRemunerationEur,
        concessionPaymentsEur: concession.concessionPaymentsEur,
        euFundedProject: concession.euFundedProject,
        euProjectInformation: concession.euProjectInformation,
        concessionaireName: concession.concessionaireName,
        concessionaireRegistrationData:
            concession.concessionaireRegistrationData,
        concessionaireNationality: concession.concessionaireNationality,
        concessionaireIsGroup: concession.concessionaireIsGroup,
        concessionaireGroupMembers: toGroupMembersInput(concession),
        concessionaireGroupRepresentative:
            concession.concessionaireGroupRepresentative,
        contractValueEur: concession.contractValueEur,
        contractSignedOn: concession.contractSignedOn,
        contractStartsOn: concession.contractStartsOn,
        contractDurationMonths: concession.contractDurationMonths,
        initialContractDurationMonths: concession.initialContractDurationMonths,
        terminatedOn: concession.terminatedOn,
    };
}

export const concessionRepository = {
    async create(concession: Concession): Promise<Concession> {
        const row = await getDatabaseClient().concession.create({
            data: {
                id: concession.id,
                concedentOrganizationId: concession.concedentOrganizationId,
                law: concession.law,
                origin: concession.origin,
                status: concession.status,
                procedureId: concession.procedureId,
                procedurePublicationNumber:
                    concession.procedurePublicationNumber,
                publicationNumber: concession.publicationNumber,
                concessionName: concession.concessionName,
                concedentName: concession.concedentName,
                isAboveEuropeanThreshold: concession.isAboveEuropeanThreshold,
                isMigrated: concession.isMigrated,
                basicDataEnrichedAt: concession.basicDataEnrichedAt,
                legacyOjsNumber: concession.legacyOjsNumber,
                hasLegacyProcedureSubject: concession.hasLegacyProcedureSubject,
                concessionSubjectType: concession.concessionSubjectType,
                constructionSubTypes: concession.constructionSubTypes,
                servicesSubTypes: concession.servicesSubTypes,
                subjectShortDescription: concession.subjectShortDescription,
                objectShortDescription: concession.objectShortDescription,
                concessionTerritory: concession.concessionTerritory,
                placesOfPerformance: toCollectionInput(
                    concession.placesOfPerformance,
                ),
                geoLat: concession.geoLat,
                geoLng: concession.geoLng,
                awardDecisionNumber: concession.awardDecisionNumber,
                awardDecisionDate: concession.awardDecisionDate,
                awardedParticipantRank: concession.awardedParticipantRank,
                awardedParticipantRankOtherExplanation:
                    concession.awardedParticipantRankOtherExplanation,
                mainCpvCode: concession.mainCpvCode,
                additionalCpvCodes: [...concession.additionalCpvCodes],
                estimatedValueEur: concession.estimatedValueEur,
                worksVolume: concession.worksVolume,
                services: toCollectionInput(concession.services),
                economicActivities: toCollectionInput(
                    concession.economicActivities,
                ),
                investmentProgramAmountEur:
                    concession.investmentProgramAmountEur,
                minimumConcessionRemunerationEur:
                    concession.minimumConcessionRemunerationEur,
                concessionPaymentsEur: concession.concessionPaymentsEur,
                euFundedProject: concession.euFundedProject,
                euProjectInformation: concession.euProjectInformation,
                concessionaireName: concession.concessionaireName,
                concessionaireRegistrationData:
                    concession.concessionaireRegistrationData,
                concessionaireNationality: concession.concessionaireNationality,
                concessionaireIsGroup: concession.concessionaireIsGroup,
                concessionaireGroupMembers: toGroupMembersInput(concession),
                concessionaireGroupRepresentative:
                    concession.concessionaireGroupRepresentative,
                contractValueEur: concession.contractValueEur,
                contractSignedOn: concession.contractSignedOn,
                contractStartsOn: concession.contractStartsOn,
                contractDurationMonths: concession.contractDurationMonths,
                initialContractDurationMonths:
                    concession.initialContractDurationMonths,
                amendmentOfConcessionId: concession.amendmentOfConcessionId,
            } satisfies OmitAuditFields<Prisma.ConcessionUncheckedCreateInput> as Prisma.ConcessionUncheckedCreateInput,
        });

        if (concession.isJointConcession) {
            await getDatabaseClient().concessionJointConcedent.createMany({
                data: concession.jointConcedents.map(
                    ({ organizationId, concedentName }, position) => ({
                        id: createUuid(),
                        concessionId: concession.id,
                        organizationId,
                        concedentName,
                        position,
                    }),
                ),
            });
        }

        return toDomain({
            ...row,
            jointConcedents: [...concession.jointConcedents],
        });
    },

    async update(concession: Concession): Promise<Concession> {
        await updateJointConcedentNames(concession);
        const row = await getDatabaseClient().concession.update({
            data: toUpdateData(concession),
            where: { id: concession.id },
            include: concessionInclude,
        });

        return toDomain(row);
    },

    // The apply-back write, conditional on the status the original was loaded
    // with. That status is carried back by the write, so a change that committed
    // while the reaction was preparing — a termination above all — would
    // otherwise be silently undone. Returns false rather than throwing when the
    // row moved, so the caller fails loudly and the handler retries the whole
    // apply-back against the newer row.
    async updateIfUnchanged(
        concession: Concession,
        expectedStatus: ConcessionStatus,
    ): Promise<boolean> {
        try {
            await getDatabaseClient().concession.update({
                data: toUpdateData(concession),
                where: { id: concession.id, status: expectedStatus },
            });
            await updateJointConcedentNames(concession);

            return true;
        } catch (error) {
            if (isRecordNotFoundError(error)) {
                return false;
            }

            throw error;
        }
    },

    async findById(id: string): Promise<Concession | null> {
        return findConcessionById(id);
    },

    // Takes the concession row's lock before reading it, so a caller whose
    // decision depends on the state it just read — the opening that allocates a
    // registry-wide sequence value only when no Lot ID is stamped yet — cannot
    // have that state moved under it by a concurrent one. Only meaningful inside
    // a transaction, which is what holds the lock until the commit.
    async findByIdForUpdate(id: string): Promise<Concession | null> {
        const rows = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "concession" WHERE "id" = ${id}::uuid FOR UPDATE
        `;

        return rows.length > 0 ? findConcessionById(id) : null;
    },

    // The one concession a completed procedure produced, if any. The `@unique`
    // procedureId makes this a single-row lookup and backs the idempotency of
    // the procedure-completion handler. It needs no amendment filter: an
    // amendment carries no procedureId at all, so it can never be matched here.
    async findByProcedureId(procedureId: string): Promise<Concession | null> {
        const row = await getDatabaseClient().concession.findUnique({
            where: { procedureId },
            include: concessionInclude,
        });

        return row ? toDomain(row) : null;
    },

    // The one amendment an original may carry, if any. The `@unique`
    // amendmentOfConcessionId makes this a single-row lookup and is the race-proof
    // guarantee behind the one-amendment-per-concession pre-check.
    async findAmendmentByOriginalId(
        originalConcessionId: string,
    ): Promise<Concession | null> {
        const row = await getDatabaseClient().concession.findUnique({
            where: { amendmentOfConcessionId: originalConcessionId },
            include: concessionInclude,
        });

        return row ? toDomain(row) : null;
    },

    // Deletes an amendment copy. The self-FK filter makes deleting an original
    // impossible through this repository — Prisma raises a not-found error rather
    // than removing the row — so a published concession can never be discarded,
    // whatever the caller passes.
    async deleteAmendment(id: string): Promise<void> {
        const amendmentFilter = {
            id,
            NOT: { amendmentOfConcessionId: null },
        } satisfies Prisma.ConcessionWhereInput;

        await getDatabaseClient().concessionJointConcedent.deleteMany({
            where: { concession: amendmentFilter },
        });
        await getDatabaseClient().concession.delete({ where: amendmentFilter });
    },

    // Every soft-deleted row old enough for the daily hard-delete sweep to
    // purge for good.
    async findDeletedBefore(cutoff: Date): Promise<Concession[]> {
        const rows = await getDatabaseClient().concession.findMany({
            where: {
                status: ConcessionStatus.Deleted,
                deletedAt: { lte: cutoff },
            },
            include: concessionInclude,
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
            status: ConcessionStatus.Deleted,
        } satisfies Prisma.ConcessionWhereInput;

        try {
            await getDatabaseClient().concessionJointConcedent.deleteMany({
                where: { concession: deletedFilter },
            });
            await getDatabaseClient().concession.delete({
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
