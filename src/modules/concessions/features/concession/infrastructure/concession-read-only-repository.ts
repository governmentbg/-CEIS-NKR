import "server-only";

import {
    ConcessionLaw,
    isLotFormConcessionLaw,
    isSpecialConcessionLaw,
    specialConcessionLaws,
} from "@/building-blocks/domain/concession-law";
import type { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { municipalities } from "@/building-blocks/domain/nomenclatures";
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
import { awaitsGazetteConfirmation } from "../../concession-publication/application/awaits-gazette-confirmation";
import { ConcessionPublicationKind } from "../../concession-publication/domain/concession-publication-kind";
import {
    ConcessionStatus,
    publishedConcessionStatuses,
} from "../domain/concession-status";
import type { ConcessionSubjectType } from "../domain/concession-subject-type";
import type {
    ConcessionAmendmentContext,
    ConcessionAmendmentSourceView,
    ConcessionEconomicActivityView,
    ConcessionKindFilter,
    ConcessionListItem,
    ConcessionListQuery,
    ConcessionMapPin,
    ConcessionPlaceOfPerformanceView,
    ConcessionProcedureOriginView,
    ConcessionServiceView,
    ConcessionSortColumn,
    PubliclyVisibleConcessionCriteria,
    PubliclyVisibleConcessionDto,
} from "./models/concession-read-models";

// Matches the literal values `public-concessions` filters the register by —
// duplicated here since a background worker cannot import that read-model
// module (see docs/modular-monolith.md, "Read-Model Modules").
const awardNoticeKind = "AWARD_NOTICE";
const publishedPublicationStatus = "published";

// Each variant appends `id` as a secondary key (same direction) so the ordering
// is total: rows that tie on the primary column keep a deterministic order
// across requests, which paginated queries need to avoid duplicates/gaps.
const concessionOrderBy: OrderByMap<
    ConcessionSortColumn,
    Prisma.ConcessionOrderByWithRelationInput[]
> = {
    concessionName: (dir) => [{ concessionName: dir }, { id: dir }],
    law: (dir) => [{ law: dir }, { id: dir }],
    status: (dir) => [{ status: dir }, { id: dir }],
    createdAt: (dir) => [{ createdAt: dir }, { id: dir }],
};

// Whether an amendment is parked waiting for an officer to report its national
// notice's Държавен вестник issue, rather than for a merge that could land at any
// moment. The listing shows such an amendment as the reachable draft it still
// is: the officer reports the issue on the amendment itself, so hiding it would
// stall the publication it is waiting on.
//
// The rule itself is `awaitsGazetteConfirmation`, shared with the publish step's
// own read; what differs here is only the shape it is answered from, since the
// listing is a paged query that cannot resolve a publication per row. The
// amendment's law is the original's, which is the row this is read from.
function isAmendmentAwaitingGazetteConfirmation(
    amendment: {
        readonly status: string;
        readonly publications: readonly {
            readonly formKey: string;
            readonly stateGazetteIssueNumber: string | null;
            readonly stateGazetteIssueDeferredAt: Date | null;
        }[];
    } | null,
    law: ConcessionLaw,
): boolean {
    if (amendment?.status !== ConcessionStatus.PendingPublication) {
        return false;
    }

    const notice = amendment.publications[0];

    return notice !== undefined && awaitsGazetteConfirmation(notice, law);
}

const awaitingEnrichmentCondition: Prisma.ConcessionWhereInput = {
    isMigrated: true,
    basicDataEnrichedAt: null,
    status: ConcessionStatus.Open,
};

function buildConcessionListWhere(
    concedentOrganizationId: string,
    search: string | undefined,
    statuses: readonly ConcessionStatus[] | undefined,
    laws: readonly ConcessionLaw[] | undefined,
    isAwaitingEnrichment: boolean | undefined,
): Prisma.ConcessionWhereInput {
    // An amendment is an editable copy of a concession, not a register entry of
    // its own, so it never appears as a second row in the concedent's list. A
    // soft-deleted draft never appears either, unconditionally — not even a
    // crafted `?status=DELETED` may select it back in.
    const conditions: Prisma.ConcessionWhereInput[] = [
        { concedentOrganizationId, amendmentOfConcessionId: null },
        { status: { not: ConcessionStatus.Deleted } },
    ];

    if (search) {
        const match = containsInsensitive(search);
        conditions.push({
            OR: [{ concessionName: match }, { publicationNumber: match }],
        });
    }

    if (statuses?.length) {
        conditions.push({ status: { in: [...statuses] } });
    }

    if (laws?.length) {
        conditions.push({ law: { in: [...laws] } });
    }

    if (isAwaitingEnrichment) {
        conditions.push(awaitingEnrichmentCondition);
    }

    return { AND: conditions };
}

function buildConcedentNameMatchCondition(
    organizationIds: readonly string[],
): Prisma.ConcessionWhereInput {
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

// Mirrors public-concessions' buildConcessionKindFilter: a joint concession is
// presented as its own kind, so it must not also answer to its primary
// concedent's type.
function buildConcessionKindCondition(
    concessionKinds: readonly ConcessionKindFilter[],
    concessionKindMatchOrganizationIds: readonly string[] | undefined,
): Prisma.ConcessionWhereInput {
    const conditions: Prisma.ConcessionWhereInput[] = [];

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

// A district criterion is answered by the municipalities it contains, mirroring
// public-concessions' toDistrictMunicipalityIds against the same nomenclature
// the write side validates against.
function toDistrictMunicipalityIds(
    districtIds: readonly string[],
): readonly string[] {
    const expanded = new Set<string>();

    for (const districtId of districtIds) {
        for (const municipality of municipalities.getByDistrictId(districtId)) {
            expanded.add(municipality.id);
        }
    }

    return [...expanded];
}

// A place criterion holds when any of the concession's placesOfPerformance rows
// carries one of the given ids: JSONB containment (`array_contains`) matches an
// array element by the fields the criterion states, ignoring the rest of the row.
function buildPlacesOfPerformanceCondition(
    rows: readonly (
        | { readonly municipality: string }
        | { readonly settlement: string }
    )[],
): Prisma.ConcessionWhereInput {
    return {
        OR: rows.map((row) => ({
            placesOfPerformance: { array_contains: [row] },
        })),
    };
}

// The concessionaire and the places of a special-law concession are hidden by
// its law and may still hold stale values, so a criterion on them cannot match
// one (docs/adr/0037-special-law-concession-basic-data-reduction.md).
function filtersBySpecialLawHiddenData(
    criteria: PubliclyVisibleConcessionCriteria,
): boolean {
    return Boolean(
        criteria.concessionaireName ||
            criteria.districtIds?.length ||
            criteria.municipalityIds?.length ||
            criteria.settlementIds?.length,
    );
}

function buildPubliclyVisibleWhere(
    criteria: PubliclyVisibleConcessionCriteria,
): Prisma.ConcessionWhereInput {
    const conditions: Prisma.ConcessionWhereInput[] = [
        {
            amendmentOfConcessionId: null,
            status: { in: [...publishedConcessionStatuses] },
        },
    ];

    if (filtersBySpecialLawHiddenData(criteria)) {
        conditions.push({ law: { notIn: [...specialConcessionLaws] } });
    }

    if (criteria.concessionName) {
        conditions.push({
            concessionName: containsInsensitive(criteria.concessionName),
        });
    }

    if (criteria.concessionaireName) {
        conditions.push({
            concessionaireName: containsInsensitive(
                criteria.concessionaireName,
            ),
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

    if (criteria.hasRelatedProcedure !== undefined) {
        conditions.push({
            procedureId: criteria.hasRelatedProcedure ? { not: null } : null,
        });
    }

    if (criteria.districtIds?.length) {
        conditions.push(
            buildPlacesOfPerformanceCondition(
                toDistrictMunicipalityIds(criteria.districtIds).map(
                    (municipalityId) => ({ municipality: municipalityId }),
                ),
            ),
        );
    }

    if (criteria.municipalityIds?.length) {
        conditions.push(
            buildPlacesOfPerformanceCondition(
                criteria.municipalityIds.map((municipalityId) => ({
                    municipality: municipalityId,
                })),
            ),
        );
    }

    if (criteria.settlementIds?.length) {
        conditions.push(
            buildPlacesOfPerformanceCondition(
                criteria.settlementIds.map((settlementId) => ({
                    settlement: settlementId,
                })),
            ),
        );
    }

    return { AND: conditions };
}

export const concessionReadOnlyRepository = {
    async findIdsAwaitingEnrichmentWorkingCopy(): Promise<string[]> {
        const rows = await getDatabaseClient().concession.findMany({
            where: {
                ...awaitingEnrichmentCondition,
                law: { in: [ConcessionLaw.Zpb, ConcessionLaw.Zv] },
                amendmentOfConcessionId: null,
                amendment: null,
            },
            select: { id: true },
            orderBy: { id: "asc" },
        });

        return rows.map((row) => row.id);
    },

    async findPubliclyVisible(
        criteria: PubliclyVisibleConcessionCriteria,
    ): Promise<readonly PubliclyVisibleConcessionDto[]> {
        return getDatabaseClient().concession.findMany({
            where: {
                AND: [
                    buildPubliclyVisibleWhere(criteria),
                    {
                        publications: {
                            some: {
                                kind: awardNoticeKind,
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
            select: {
                id: true,
                concessionName: true,
                publicationNumber: true,
            },
        });
    },

    // concessionIds scopes the digest sweep for parallel integration tests
    async findChangedPubliclyVisible(
        concessionIds: readonly string[],
        updatedFrom: Date,
        updatedBefore: Date,
    ): Promise<readonly PubliclyVisibleConcessionDto[]> {
        if (concessionIds.length === 0) {
            return [];
        }

        const updatedInWindow = { gte: updatedFrom, lt: updatedBefore };

        return getDatabaseClient().concession.findMany({
            where: {
                id: { in: [...concessionIds] },
                amendmentOfConcessionId: null,
                status: { in: [...publishedConcessionStatuses] },
                publications: {
                    some: {
                        kind: awardNoticeKind,
                        status: publishedPublicationStatus,
                        publishedAt: { not: null },
                    },
                },
                OR: [
                    { updatedAt: updatedInWindow },
                    {
                        concessionDocuments: {
                            some: { updatedAt: updatedInWindow },
                        },
                    },
                    {
                        concessionDocuments: {
                            some: {
                                entries: {
                                    some: { updatedAt: updatedInWindow },
                                },
                            },
                        },
                    },
                    { publications: { some: { updatedAt: updatedInWindow } } },
                    {
                        subcontractingContracts: {
                            some: { updatedAt: updatedInWindow },
                        },
                    },
                    // Only a publication counts: an autosave or a mirrored
                    // status moves updatedAt, and neither is news to a
                    // subscriber.
                    {
                        executionInfos: {
                            some: { publishedAt: updatedInWindow },
                        },
                    },
                    { terminationInfo: { publishedAt: updatedInWindow } },
                ],
            },
            select: {
                id: true,
                concessionName: true,
                publicationNumber: true,
            },
        });
    },

    async findPubliclyVisibleById(
        concessionId: string,
    ): Promise<PubliclyVisibleConcessionDto | null> {
        return getDatabaseClient().concession.findFirst({
            where: {
                id: concessionId,
                amendmentOfConcessionId: null,
                status: { in: [...publishedConcessionStatuses] },
                publications: {
                    some: {
                        kind: awardNoticeKind,
                        status: publishedPublicationStatus,
                        publishedAt: { not: null },
                    },
                },
            },
            select: {
                id: true,
                concessionName: true,
                publicationNumber: true,
            },
        });
    },

    async isPubliclyVisible(concessionId: string): Promise<boolean> {
        const count = await getDatabaseClient().concession.count({
            where: {
                id: concessionId,
                amendmentOfConcessionId: null,
                status: { in: [...publishedConcessionStatuses] },
                publications: {
                    some: {
                        kind: awardNoticeKind,
                        status: publishedPublicationStatus,
                        publishedAt: { not: null },
                    },
                },
            },
        });

        return count > 0;
    },

    async countAwaitingEnrichment(
        concedentOrganizationId: string,
    ): Promise<number> {
        return getDatabaseClient().concession.count({
            where: {
                concedentOrganizationId,
                amendmentOfConcessionId: null,
                ...awaitingEnrichmentCondition,
            },
        });
    },

    async findAll(
        query: ConcessionListQuery,
    ): Promise<PaginatedResult<ConcessionListItem>> {
        const {
            sortBy,
            order,
            search,
            concedentOrganizationId,
            statuses,
            laws,
            isAwaitingEnrichment,
        } = query;

        const where = buildConcessionListWhere(
            concedentOrganizationId,
            search,
            statuses,
            laws,
            isAwaitingEnrichment,
        );

        const orderBy = resolveOrderBy(
            concessionOrderBy,
            [{ createdAt: "desc" }, { id: "desc" }],
            sortBy,
            order,
        );

        const database = getDatabaseClient();

        return runPaginatedQuery(query, {
            countMatching: () => database.concession.count({ where }),
            fetchPage: async (skip, take) => {
                const concessions = await database.concession.findMany({
                    orderBy,
                    skip,
                    take,
                    select: {
                        id: true,
                        concessionName: true,
                        law: true,
                        origin: true,
                        isAboveEuropeanThreshold: true,
                        isMigrated: true,
                        basicDataEnrichedAt: true,
                        concessionSubjectType: true,
                        publicationNumber: true,
                        status: true,
                        createdAt: true,
                        procedureId: true,
                        amendment: {
                            select: {
                                id: true,
                                status: true,
                                // The amendment's own notice, to decide whether
                                // it is waiting on an officer rather than on a
                                // merge. Selected here so the listing stays one
                                // query rather than one per row.
                                publications: {
                                    where: {
                                        kind: ConcessionPublicationKind.AmendmentNotice,
                                    },
                                    orderBy: { createdAt: "asc" },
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

                return concessions.map((concession) => ({
                    id: concession.id,
                    concessionName: concession.concessionName,
                    law: concession.law as ConcessionLaw,
                    origin: concession.origin as ConcessionOrigin,
                    isAboveEuropeanThreshold:
                        concession.isAboveEuropeanThreshold,
                    isMigrated: concession.isMigrated,
                    concessionSubjectType:
                        concession.concessionSubjectType as ConcessionSubjectType | null,
                    publicationNumber: concession.publicationNumber,
                    status: concession.status as ConcessionStatus,
                    createdAt: concession.createdAt,
                    procedureId: concession.procedureId,
                    amendmentId: concession.amendment?.id ?? null,
                    amendmentStatus:
                        (concession.amendment?.status as ConcessionStatus) ??
                        null,
                    isAmendmentAwaitingGazetteConfirmation:
                        isAmendmentAwaitingGazetteConfirmation(
                            concession.amendment,
                            concession.law as ConcessionLaw,
                        ),
                    canCreateAmendment:
                        concession.amendment === null &&
                        concession.status === ConcessionStatus.Open,
                    isAwaitingEnrichment:
                        concession.isMigrated &&
                        concession.basicDataEnrichedAt === null &&
                        concession.status === ConcessionStatus.Open,
                    isEnrichedThroughWorkingCopy:
                        concession.isMigrated &&
                        concession.basicDataEnrichedAt === null &&
                        concession.status === ConcessionStatus.Open &&
                        isLotFormConcessionLaw(concession.law as ConcessionLaw),
                    canDelete:
                        concession.status === ConcessionStatus.Draft &&
                        concession.procedureId === null,
                }));
            },
        });
    },

    // The primary site is the first place of performance, which lives inside a
    // JSON column, so the "has a place" predicate is applied after the read
    // rather than in the WHERE clause. Everything a pin needs to be excluded on
    // in SQL — status, coordinates, Lot ID — still is, so the read stays scoped
    // to published concessions rather than scanning the table.
    async findAllForPublicMap(): Promise<readonly ConcessionMapPin[]> {
        const database = getDatabaseClient();

        const concessions = await database.concession.findMany({
            select: {
                id: true,
                publicationNumber: true,
                concessionName: true,
                geoLat: true,
                geoLng: true,
                placesOfPerformance: true,
                status: true,
                law: true,
                isAboveEuropeanThreshold: true,
            },
            where: {
                // Redundant with the status filter today, and kept anyway: the
                // amendment carries a copied publicationNumber, and a filter that
                // is correct only because of a second, unrelated predicate is one
                // status change away from leaking.
                amendmentOfConcessionId: null,
                status: { in: [...publishedConcessionStatuses] },
                geoLat: { not: null },
                geoLng: { not: null },
                publicationNumber: { not: null },
            },
        });

        return concessions.flatMap((concession): ConcessionMapPin[] => {
            const pin = {
                id: concession.id,
                publicationNumber: concession.publicationNumber as string,
                concessionName: concession.concessionName,
                geoLat: concession.geoLat as number,
                geoLng: concession.geoLng as number,
                status: concession.status,
                isAboveEuropeanThreshold: concession.isAboveEuropeanThreshold,
            };

            // Its law hides the places of a special-law concession, which may
            // still hold stale rows, so it is placed by its coordinates alone
            // (docs/adr/0037-special-law-concession-basic-data-reduction.md).
            if (isSpecialConcessionLaw(concession.law)) {
                return [{ ...pin, primarySite: null }];
            }

            const primarySite = (
                concession.placesOfPerformance as
                    | ConcessionPlaceOfPerformanceView[]
                    | null
            )?.[0];

            if (!primarySite) {
                return [];
            }

            return [
                {
                    ...pin,
                    primarySite: {
                        settlement: primarySite.settlement,
                        municipality: primarySite.municipality,
                    },
                },
            ];
        });
    },

    // The reverse of findProcedureReference: the concession a procedure produced.
    // `procedureId` is unique, so at most one row matches, and an amendment never
    // matches — it carries no procedureId of its own.
    async findByProcedureIdReference(
        procedureId: string,
    ): Promise<ConcessionProcedureOriginView | null> {
        const concession = await getDatabaseClient().concession.findUnique({
            where: { procedureId },
            select: {
                id: true,
                concedentOrganizationId: true,
                concessionName: true,
                publicationNumber: true,
            },
        });

        return concession ?? null;
    },

    // The procedure a concession came from, for a caller that holds an amendment
    // and needs its original's origin: an amendment carries no procedureId of its
    // own by design.
    async findProcedureReference(
        id: string,
    ): Promise<{ readonly procedureId: string | null } | null> {
        const concession = await getDatabaseClient().concession.findUnique({
            where: { id },
            select: { procedureId: true },
        });

        return concession ?? null;
    },

    // The pre-amendment values an amendment notice reports as «било». Read as a
    // projection rather than as the whole entity so the diff's inputs are stated
    // in one place: a §7 section that compares a field nobody added here has no
    // value to compare against and reports no change, which is a compile error
    // rather than a silently empty notice section.
    async findAmendmentSource(
        id: string,
    ): Promise<ConcessionAmendmentSourceView | null> {
        const concession = await getDatabaseClient().concession.findUnique({
            where: { id },
            select: {
                contractValueEur: true,
                contractDurationMonths: true,
                mainCpvCode: true,
                additionalCpvCodes: true,
                worksVolume: true,
                investmentProgramAmountEur: true,
                minimumConcessionRemunerationEur: true,
                concessionPaymentsEur: true,
                concessionaireName: true,
                concessionaireRegistrationData: true,
                concessionaireNationality: true,
                services: true,
                economicActivities: true,
            },
        });

        if (!concession) {
            return null;
        }

        return {
            contractValueEur: concession.contractValueEur?.toNumber() ?? null,
            contractDurationMonths: concession.contractDurationMonths,
            mainCpvCode: concession.mainCpvCode,
            additionalCpvCodes: concession.additionalCpvCodes,
            worksVolume: concession.worksVolume,
            investmentProgramAmountEur:
                concession.investmentProgramAmountEur?.toNumber() ?? null,
            minimumConcessionRemunerationEur:
                concession.minimumConcessionRemunerationEur?.toNumber() ?? null,
            concessionPaymentsEur:
                concession.concessionPaymentsEur?.toNumber() ?? null,
            concessionaireName: concession.concessionaireName,
            concessionaireRegistrationData:
                concession.concessionaireRegistrationData,
            concessionaireNationality: concession.concessionaireNationality,
            services:
                (concession.services as ConcessionServiceView[] | null) ?? [],
            economicActivities:
                (concession.economicActivities as
                    | ConcessionEconomicActivityView[]
                    | null) ?? [],
        };
    },

    // The amendment relationship for one concession, following the self-relation
    // both ways in a single query: `amendmentOf` yields the original (and its
    // name) when this row is itself an amendment, while `amendment` yields the
    // existing amendment when this row is an original.
    async findAmendmentContext(
        id: string,
    ): Promise<ConcessionAmendmentContext | null> {
        const concession = await getDatabaseClient().concession.findUnique({
            where: { id },
            select: {
                id: true,
                status: true,
                concedentOrganizationId: true,
                amendmentOfConcessionId: true,
                amendmentOf: { select: { concessionName: true } },
                amendment: { select: { id: true, status: true } },
            },
        });

        if (!concession) {
            return null;
        }

        return {
            id: concession.id,
            status: concession.status as ConcessionStatus,
            concedentOrganizationId: concession.concedentOrganizationId,
            amendmentOfConcessionId: concession.amendmentOfConcessionId,
            amendmentId: concession.amendment?.id ?? null,
            amendmentStatus:
                (concession.amendment?.status as ConcessionStatus) ?? null,
        };
    },
};
