import "server-only";

import {
    type OrderByMap,
    type PaginatedResult,
    resolveOrderBy,
    runPaginatedQuery,
} from "@/building-blocks/domain/pagination";
import {
    containsInsensitive,
    getDatabaseClient,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
// Imported past the feature barrel: the barrel reaches back into this feature,
// so routing these through it would close a cycle between the two.
import { awaitsGazetteConfirmation } from "../../procedure-publication/application/awaits-gazette-confirmation";
import { ProcedurePublicationKind } from "../../procedure-publication/domain/procedure-publication-kind";
import type { ConcessionSubjectType } from "../domain/concession-subject-type";
import type {
    AwardCriterion,
    ProcedureBusinessActivity,
} from "../domain/procedure";
import type { ProcedureBatchStatus } from "../domain/procedure-batch-status";
import {
    isAmendableProcedureStatus,
    isAwaitingProcedureEnrichment,
    liveProcedureStatuses,
    ProcedureStatus,
    publishedProcedureStatuses,
} from "../domain/procedure-status";
import type { ProcedureType } from "../domain/procedure-type";
import type {
    ConcessionKindFilter,
    ProcedureAmendmentContext,
    ProcedureBasicDataRow,
    ProcedureDecisionsNav,
    ProcedureListItem,
    ProcedureListQuery,
    ProcedureMapPin,
    ProcedureSortColumn,
    PubliclyVisibleProcedureCriteria,
    PubliclyVisibleProcedureDto,
} from "./models/procedure-read-models";
import {
    batchTimelineProceduresArgs,
    toBatchTimelineRow,
} from "./procedure-batch-timeline-query";

// Matches the literal values `public-procedures` filters the register by —
// duplicated here since a background worker cannot import that read-model
// module (see docs/modular-monolith.md, "Read-Model Modules").
const concessionNoticeKind = "CONCESSION_NOTICE";
const publishedPublicationStatus = "published";

// A procedure the previous registry published only in TED was migrated without
// a national notice and is public all the same (ADR migration-0006).
const publiclyVisibleWhere: Prisma.ProcedureWhereInput = {
    amendmentOfProcedureId: null,
    status: { in: [...publishedProcedureStatuses] },
    OR: [
        {
            publications: {
                some: {
                    kind: concessionNoticeKind,
                    status: publishedPublicationStatus,
                    publishedAt: { not: null },
                },
            },
        },
        { isMigrated: true },
    ],
};

// The registry file number lives on the batch the procedure is entered in, so
// every reader of it joins.
const publiclyVisibleSelect = {
    id: true,
    concessionName: true,
    batch: { select: { publicationNumber: true } },
} satisfies Prisma.ProcedureSelect;

function toPubliclyVisibleDto(
    procedure: Prisma.ProcedureGetPayload<{
        select: typeof publiclyVisibleSelect;
    }>,
): PubliclyVisibleProcedureDto {
    return {
        id: procedure.id,
        concessionName: procedure.concessionName,
        publicationNumber: procedure.batch?.publicationNumber ?? null,
    };
}

// Each variant appends `id` as a secondary key (same direction) so the ordering
// is total: rows that tie on the primary column keep a deterministic order
// across requests, which paginated queries need to avoid duplicates/gaps.
const procedureOrderBy: OrderByMap<
    ProcedureSortColumn,
    Prisma.ProcedureOrderByWithRelationInput[]
> = {
    concessionName: (dir) => [{ concessionName: dir }, { id: dir }],
    isAboveEuropeanThreshold: (dir) => [
        { isAboveEuropeanThreshold: dir },
        { id: dir },
    ],
    status: (dir) => [{ status: dir }, { id: dir }],
    createdAt: (dir) => [{ createdAt: dir }, { id: dir }],
};

// Builds the list filter: always scoped to the owning concedent and to real
// procedures (amendmentOfProcedureId = null, so an amendment copy never appears
// as a second draft), intersected (AND) with the optional free-text search over
// name and publication number, and the status filter.
const awaitingEnrichmentCondition: Prisma.ProcedureWhereInput = {
    isMigrated: true,
    basicDataEnrichedAt: null,
    status: { in: [...liveProcedureStatuses] },
};

function buildProcedureListWhere(
    concedentOrganizationId: string,
    search: string | undefined,
    statuses: readonly ProcedureStatus[] | undefined,
    isAwaitingEnrichment: boolean | undefined,
): Prisma.ProcedureWhereInput {
    // A soft-deleted draft never appears in the concedent's list,
    // unconditionally — not even a crafted `?status=DELETED` may select it
    // back in.
    const conditions: Prisma.ProcedureWhereInput[] = [
        { concedentOrganizationId, amendmentOfProcedureId: null },
        { status: { not: ProcedureStatus.Deleted } },
    ];

    if (search) {
        const match = containsInsensitive(search);
        conditions.push({
            OR: [
                { concessionName: match },
                { batch: { publicationNumber: match } },
            ],
        });
    }

    if (statuses?.length) {
        conditions.push({ status: { in: [...statuses] } });
    }

    if (isAwaitingEnrichment) {
        conditions.push(awaitingEnrichmentCondition);
    }

    return { AND: conditions };
}

function buildConcedentNameMatchCondition(
    organizationIds: readonly string[],
): Prisma.ProcedureWhereInput {
    return {
        OR: [
            { concedentOrganizationId: { in: [...organizationIds] } },
            {
                jointConcedents: {
                    some: { organizationId: { in: [...organizationIds] } },
                },
            },
        ],
    };
}

// Mirrors public-procedures' buildConcessionKindFilter: a joint concession is
// presented as its own kind, so it must not also answer to its primary
// concedent's type.
function buildConcessionKindCondition(
    concessionKinds: readonly ConcessionKindFilter[],
    concessionKindMatchOrganizationIds: readonly string[] | undefined,
): Prisma.ProcedureWhereInput {
    const conditions: Prisma.ProcedureWhereInput[] = [];

    if (concessionKinds.includes("joint")) {
        conditions.push({ jointConcedents: { some: {} } });
    }

    const nonJointKinds = concessionKinds.filter((kind) => kind !== "joint");
    if (nonJointKinds.length) {
        conditions.push({
            jointConcedents: { none: {} },
            ...(concessionKindMatchOrganizationIds
                ? {
                      concedentOrganizationId: {
                          in: [...concessionKindMatchOrganizationIds],
                      },
                  }
                : {}),
        });
    }

    return { OR: conditions };
}

function buildPubliclyVisibleWhere(
    criteria: PubliclyVisibleProcedureCriteria,
): Prisma.ProcedureWhereInput {
    const conditions: Prisma.ProcedureWhereInput[] = [
        {
            amendmentOfProcedureId: null,
            status: { in: [...publishedProcedureStatuses] },
        },
    ];

    if (criteria.concessionName) {
        conditions.push({
            concessionName: containsInsensitive(criteria.concessionName),
        });
    }

    if (criteria.concedentNameMatchOrganizationIds) {
        conditions.push(
            buildConcedentNameMatchCondition(
                criteria.concedentNameMatchOrganizationIds,
            ),
        );
    }

    if (criteria.concessionKinds?.length) {
        conditions.push(
            buildConcessionKindCondition(
                criteria.concessionKinds,
                criteria.concessionKindMatchOrganizationIds,
            ),
        );
    }

    if (criteria.procedureTypes?.length) {
        conditions.push({
            procedureType: { in: [...criteria.procedureTypes] },
        });
    }

    if (criteria.subjectTypes?.length) {
        conditions.push({
            concessionSubjectType: { in: [...criteria.subjectTypes] },
        });
    }

    if (criteria.isAboveEuropeanThreshold !== undefined) {
        conditions.push({
            isAboveEuropeanThreshold: criteria.isAboveEuropeanThreshold,
        });
    }

    return { AND: conditions };
}

// Whether an amendment is parked waiting for an officer to report its
// corrigendum's Държавен вестник issue, rather than for a merge that could land
// at any moment. The listing shows such an amendment as the reachable draft it
// still is: the officer reports the issue on the amendment itself, so hiding it
// would stall the publication it is waiting on
// (docs/adr/0022-procedure-amendment-gazette-publication.md).
//
// The rule itself is `awaitsGazetteConfirmation`, shared with the publish step's
// own read; what differs here is only the shape it is answered from, since the
// listing is a paged query that cannot resolve a publication per row.
function isAmendmentAwaitingGazetteConfirmation(
    amendment: {
        readonly status: ProcedureStatus;
        readonly publications: readonly {
            readonly formKey: string;
            readonly stateGazetteIssueNumber: string | null;
            readonly stateGazetteIssueDeferredAt: Date | null;
        }[];
    } | null,
): boolean {
    if (amendment?.status !== ProcedureStatus.PendingPublication) {
        return false;
    }

    const corrigendum = amendment.publications[0];

    return (
        corrigendum !== undefined &&
        awaitsGazetteConfirmation({
            formKey: corrigendum.formKey,
            kind: ProcedurePublicationKind.Corrigendum,
            stateGazetteIssueNumber: corrigendum.stateGazetteIssueNumber,
            stateGazetteIssueDeferredAt:
                corrigendum.stateGazetteIssueDeferredAt,
        })
    );
}

export const procedureReadOnlyRepository = {
    async findPubliclyVisible(
        criteria: PubliclyVisibleProcedureCriteria,
    ): Promise<readonly PubliclyVisibleProcedureDto[]> {
        const procedures = await getDatabaseClient().procedure.findMany({
            where: {
                AND: [
                    buildPubliclyVisibleWhere(criteria),
                    {
                        publications: {
                            some: {
                                kind: concessionNoticeKind,
                                status: publishedPublicationStatus,
                                publishedAt: {
                                    gte: criteria.noticePublishedFrom,
                                    lt: criteria.noticePublishedBefore,
                                },
                            },
                        },
                    },
                ],
            },
            select: publiclyVisibleSelect,
        });

        return procedures.map(toPubliclyVisibleDto);
    },

    // procedureIds scopes the digest sweep for parallel integration tests
    async findChangedPubliclyVisible(
        procedureIds: readonly string[],
        updatedFrom: Date,
        updatedBefore: Date,
    ): Promise<readonly PubliclyVisibleProcedureDto[]> {
        if (procedureIds.length === 0) {
            return [];
        }

        const updatedInWindow = { gte: updatedFrom, lt: updatedBefore };

        // Closing the registry file is a visible change to every procedure in
        // it; attaching or replacing the closing document is not, so the batch
        // is matched on `closedOn` rather than on its `updatedAt`.
        const procedures = await getDatabaseClient().procedure.findMany({
            where: {
                id: { in: [...procedureIds] },
                AND: [
                    publiclyVisibleWhere,
                    {
                        OR: [
                            { updatedAt: updatedInWindow },
                            {
                                procedureDocuments: {
                                    some: { updatedAt: updatedInWindow },
                                },
                            },
                            {
                                procedureDocuments: {
                                    some: {
                                        entries: {
                                            some: {
                                                updatedAt: updatedInWindow,
                                            },
                                        },
                                    },
                                },
                            },
                            {
                                publications: {
                                    some: { updatedAt: updatedInWindow },
                                },
                            },
                            { batch: { closedOn: updatedInWindow } },
                        ],
                    },
                ],
            },
            select: publiclyVisibleSelect,
        });

        return procedures.map(toPubliclyVisibleDto);
    },

    async findPubliclyVisibleById(
        procedureId: string,
    ): Promise<PubliclyVisibleProcedureDto | null> {
        const procedure = await getDatabaseClient().procedure.findFirst({
            where: { id: procedureId, ...publiclyVisibleWhere },
            select: publiclyVisibleSelect,
        });

        return procedure ? toPubliclyVisibleDto(procedure) : null;
    },

    async isPubliclyVisible(procedureId: string): Promise<boolean> {
        const count = await getDatabaseClient().procedure.count({
            where: { id: procedureId, ...publiclyVisibleWhere },
        });

        return count > 0;
    },

    async countAwaitingEnrichment(
        concedentOrganizationId: string,
    ): Promise<number> {
        return getDatabaseClient().procedure.count({
            where: {
                concedentOrganizationId,
                amendmentOfProcedureId: null,
                ...awaitingEnrichmentCondition,
            },
        });
    },

    async findAll(
        query: ProcedureListQuery,
    ): Promise<PaginatedResult<ProcedureListItem>> {
        const {
            sortBy,
            order,
            search,
            concedentOrganizationId,
            statuses,
            isAwaitingEnrichment,
        } = query;

        const where = buildProcedureListWhere(
            concedentOrganizationId,
            search,
            statuses,
            isAwaitingEnrichment,
        );

        const orderBy = resolveOrderBy(
            procedureOrderBy,
            [{ createdAt: "desc" }, { id: "desc" }],
            sortBy,
            order,
        );

        const database = getDatabaseClient();

        return runPaginatedQuery(query, {
            countMatching: () => database.procedure.count({ where }),
            fetchPage: async (skip, take) => {
                const procedures = await database.procedure.findMany({
                    orderBy,
                    skip,
                    take,
                    select: {
                        id: true,
                        concessionName: true,
                        isAboveEuropeanThreshold: true,
                        isMigrated: true,
                        basicDataEnrichedAt: true,
                        batch: {
                            select: {
                                publicationNumber: true,
                                status: true,
                                procedures: batchTimelineProceduresArgs,
                            },
                        },
                        status: true,
                        createdAt: true,
                        amendment: {
                            select: {
                                id: true,
                                status: true,
                                // The amendment's corrigendum, newest first, to
                                // decide whether it is waiting on an officer
                                // rather than on a merge. Selected here so the
                                // listing stays one query rather than one per
                                // row.
                                publications: {
                                    where: {
                                        kind: ProcedurePublicationKind.Corrigendum,
                                    },
                                    orderBy: { createdAt: "desc" },
                                    take: 1,
                                    select: {
                                        formKey: true,
                                        stateGazetteIssueNumber: true,
                                        stateGazetteIssueDeferredAt: true,
                                    },
                                },
                            },
                        },
                    },
                    where,
                });

                return procedures.map((procedure) => ({
                    id: procedure.id,
                    concessionName: procedure.concessionName,
                    isAboveEuropeanThreshold:
                        procedure.isAboveEuropeanThreshold,
                    isMigrated: procedure.isMigrated,
                    isAwaitingEnrichment: isAwaitingProcedureEnrichment({
                        status: procedure.status,
                        isMigrated: procedure.isMigrated,
                        basicDataEnrichedAt: procedure.basicDataEnrichedAt,
                    }),
                    publicationNumber:
                        procedure.batch?.publicationNumber ?? null,
                    batchStatus:
                        (procedure.batch?.status as ProcedureBatchStatus) ??
                        null,
                    batchProcedures:
                        procedure.batch?.procedures.map(toBatchTimelineRow) ??
                        [],
                    status: procedure.status,
                    createdAt: procedure.createdAt,
                    amendmentId: procedure.amendment?.id ?? null,
                    amendmentStatus: procedure.amendment?.status ?? null,
                    isAmendmentAwaitingGazetteConfirmation:
                        isAmendmentAwaitingGazetteConfirmation(
                            procedure.amendment,
                        ),
                    canCreateAmendment: isAmendableProcedureStatus(
                        procedure.status,
                    ),
                    canDelete: procedure.status === ProcedureStatus.Draft,
                }));
            },
        });
    },

    // The amendment relationship for one procedure, following the self-relation
    // both ways in a single query: `amendmentOf` yields the original (and its
    // name) when this row is itself an amendment, while `amendment` yields the
    // existing amendment when this row is an original.
    async findAmendmentContext(
        id: string,
    ): Promise<ProcedureAmendmentContext | null> {
        const procedure = await getDatabaseClient().procedure.findUnique({
            where: { id },
            select: {
                id: true,
                status: true,
                concedentOrganizationId: true,
                amendmentOfProcedureId: true,
                amendmentOf: { select: { concessionName: true } },
                amendment: { select: { id: true, status: true } },
            },
        });

        if (!procedure) {
            return null;
        }

        return {
            id: procedure.id,
            status: procedure.status as ProcedureStatus,
            concedentOrganizationId: procedure.concedentOrganizationId,
            amendmentOfProcedureId: procedure.amendmentOfProcedureId,
            amendmentId: procedure.amendment?.id ?? null,
            amendmentStatus:
                (procedure.amendment?.status as ProcedureStatus) ?? null,
        };
    },

    // The decisions the procedure nav lists, for a procedure or an amendment of
    // one. A decision only reaches an original by being applied back, so every
    // decision on the original is merged history; an amendment additionally
    // carries the one it is still preparing. Both sides are read in a single
    // query by following the self-relation to the original.
    async findDecisionsNav(id: string): Promise<ProcedureDecisionsNav | null> {
        const decisions = {
            select: { id: true, decisionNumber: true, decisionDate: true },
            // `createdAt` is not unique, so `id` keeps the order — and the
            // "newest" pick below — stable when two decisions share a timestamp.
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        } satisfies Prisma.Procedure$amendmentDecisionsArgs;

        const procedure = await getDatabaseClient().procedure.findUnique({
            where: { id },
            select: {
                concedentOrganizationId: true,
                isMigrated: true,
                repeatOfProcedureId: true,
                openingDecision: { select: { id: true } },
                amendmentDecisions: decisions,
                amendmentOf: {
                    select: {
                        isMigrated: true,
                        repeatOfProcedureId: true,
                        openingDecision: { select: { id: true } },
                        amendmentDecisions: decisions,
                    },
                },
            },
        });

        if (!procedure) {
            return null;
        }

        const original = procedure.amendmentOf;
        const isRepeat = (original ?? procedure).repeatOfProcedureId !== null;

        return {
            concedentOrganizationId: procedure.concedentOrganizationId,
            // An amendment shows the original's opening decision, so it has one
            // exactly when the original does. A repeat is opened by the decision
            // that terminated its predecessor (ADR 0039).
            hasOpeningDecision:
                isRepeat || (original ?? procedure).openingDecision !== null,
            isRepeat,
            isMigrated: (original ?? procedure).isMigrated,
            appliedAmendmentDecisions:
                original?.amendmentDecisions ?? procedure.amendmentDecisions,
            // The newest of the amendment's own decisions, so the nav points at
            // the same decision the publish validation reads through
            // findByProcedureId.
            currentAmendmentDecision: original
                ? (procedure.amendmentDecisions.at(-1) ?? null)
                : null,
        };
    },

    async findBasicDataById(id: string): Promise<ProcedureBasicDataRow | null> {
        const procedure = await getDatabaseClient().procedure.findUnique({
            where: { id },
            select: {
                id: true,
                concedentOrganizationId: true,
                status: true,
                concessionName: true,
                concedentName: true,
                isMigrated: true,
                basicDataEnrichedAt: true,
                batchId: true,
                batch: { select: { publicationNumber: true } },
                isAboveEuropeanThreshold: true,
                concessionSubjectType: true,
                constructionSubTypes: true,
                servicesSubTypes: true,
                isSectorActivity: true,
                isReservedConcession: true,
                subjectShortDescription: true,
                cpvMain: true,
                cpvAdditional: true,
                businessActivities: true,
                objectSettlement: true,
                objectMunicipality: true,
                objectNutsCode: true,
                objectShortDescription: true,
                concessionTerritory: true,
                hasAccessories: true,
                accessoriesDescription: true,
                geoLat: true,
                geoLng: true,
                estimatedValueEur: true,
                estimatedValueBgn: true,
                maxDurationMonths: true,
                durationCanChangeByOffer: true,
                procedureType: true,
                submissionDeadline: true,
                awardCriteria: true,
                euFunded: true,
                euProjectInfo: true,
                jointConcedents: {
                    select: { organizationId: true, concedentName: true },
                    orderBy: { position: "asc" },
                },
                amendmentOfProcedureId: true,
            },
        });

        if (!procedure) {
            return null;
        }

        return {
            id: procedure.id,
            concedentOrganizationId: procedure.concedentOrganizationId,
            status: procedure.status as ProcedureStatus,
            concessionName: procedure.concessionName,
            concedentName: procedure.concedentName,
            isMigrated: procedure.isMigrated,
            isAwaitingEnrichment: isAwaitingProcedureEnrichment({
                status: procedure.status as ProcedureStatus,
                isMigrated: procedure.isMigrated,
                basicDataEnrichedAt: procedure.basicDataEnrichedAt,
            }),
            isAmendment: procedure.amendmentOfProcedureId !== null,
            batchId: procedure.batchId,
            publicationNumber: procedure.batch?.publicationNumber ?? null,
            isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
            concessionSubjectType:
                procedure.concessionSubjectType as ConcessionSubjectType | null,
            constructionSubTypes: procedure.constructionSubTypes,
            servicesSubTypes: procedure.servicesSubTypes,
            isSectorActivity: procedure.isSectorActivity,
            isReservedConcession: procedure.isReservedConcession,
            subjectShortDescription: procedure.subjectShortDescription,
            cpvMain: procedure.cpvMain,
            cpvAdditional: procedure.cpvAdditional,
            businessActivities:
                (procedure.businessActivities as
                    | ProcedureBusinessActivity[]
                    | null) ?? [],
            objectSettlement: procedure.objectSettlement,
            objectMunicipality: procedure.objectMunicipality,
            objectNutsCode: procedure.objectNutsCode,
            objectShortDescription: procedure.objectShortDescription,
            concessionTerritory: procedure.concessionTerritory,
            hasAccessories: procedure.hasAccessories,
            accessoriesDescription: procedure.accessoriesDescription,
            geoLat: procedure.geoLat,
            geoLng: procedure.geoLng,
            estimatedValueEur: procedure.estimatedValueEur?.toNumber() ?? null,
            estimatedValueBgn: procedure.estimatedValueBgn?.toNumber() ?? null,
            maxDurationMonths: procedure.maxDurationMonths,
            durationCanChangeByOffer: procedure.durationCanChangeByOffer,
            procedureType: procedure.procedureType as ProcedureType | null,
            submissionDeadline: procedure.submissionDeadline,
            awardCriteria: procedure.awardCriteria as
                | readonly AwardCriterion[]
                | null,
            euFunded: procedure.euFunded,
            euProjectInfo: procedure.euProjectInfo,
            jointConcedents: procedure.jointConcedents,
        };
    },

    async findAllForPublicMap(): Promise<readonly ProcedureMapPin[]> {
        const database = getDatabaseClient();

        const procedures = await database.procedure.findMany({
            select: {
                id: true,
                batch: {
                    select: {
                        publicationNumber: true,
                        procedures: {
                            where: publiclyVisibleWhere,
                            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
                            select: { id: true, repeatOfProcedureId: true },
                        },
                    },
                },
                concessionName: true,
                geoLat: true,
                geoLng: true,
                objectSettlement: true,
                objectMunicipality: true,
                status: true,
                isAboveEuropeanThreshold: true,
            },
            where: {
                status: { in: [...publishedProcedureStatuses] },
                geoLat: { not: null },
                geoLng: { not: null },
                batchId: { not: null },
                objectSettlement: { not: null },
                objectMunicipality: { not: null },
            },
        });

        return procedures.map((procedure) => ({
            id: procedure.id,
            publicationNumber: procedure.batch?.publicationNumber as string,
            concessionName: procedure.concessionName,
            geoLat: procedure.geoLat as number,
            geoLng: procedure.geoLng as number,
            objectSettlement: procedure.objectSettlement as string,
            objectMunicipality: procedure.objectMunicipality as string,
            status: procedure.status,
            isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
            batchProcedures: procedure.batch?.procedures ?? [],
        }));
    },
};
