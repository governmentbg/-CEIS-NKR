import "server-only";

import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    isSpecialConcessionLaw,
    specialConcessionLaws,
} from "@/building-blocks/domain/concession-law";
import { municipalities } from "@/building-blocks/domain/nomenclatures";
import {
    type OrderByMap,
    type PaginatedResult,
    runPaginatedQuery,
    type SortDirection,
    sortDirection,
} from "@/building-blocks/domain/pagination";
import {
    containsInsensitive,
    getDatabaseClient,
} from "@/building-blocks/infrastructure/database";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import type { Prisma } from "@/generated/prisma/client";
import {
    ConcessionKind,
    type PublicConcessionFilterCriteria,
    type PublicConcessionLaw,
    type PublicConcessionRegisterQuery,
    type PublicConcessionSortColumn,
    type PublicConcessionStatus,
    type PublicConcessionSubjectType,
    publicConcessionStatuses,
} from "../domain/public-concession-register-query";
import type {
    PublicConcessionPlace,
    PublicConcessionRegisterItem,
} from "./models/public-concession-register-read-models";

// This module reads tables that other modules own (see the read-model module
// rules in docs/modular-monolith.md). The register presents one row per
// published concession together with its concedent and the procedure it came
// from, and assembling that from three separate module reads meant three round
// trips plus in-memory stitching — so the whole row is selected here in one
// query instead.

const awardNoticeKind = "AWARD_NOTICE";
const publishedPublicationStatus = "published";

const publishedAwardNoticeWhere = {
    kind: awardNoticeKind,
    status: publishedPublicationStatus,
    publishedAt: { not: null },
} satisfies Prisma.ConcessionPublicationWhereInput;

// The previous registry published an above-threshold concession only in TED,
// so it was migrated without a published award notice and never gains one; it
// stays public as it was in the old register
// (docs/adr/migration/migration-0007-legacy-concessions-migration.md).
const migratedWithoutNoticeWhere: Prisma.ConcessionWhereInput = {
    isMigrated: true,
    publications: { none: publishedAwardNoticeWhere },
};

// Each variant appends `id` as a secondary key (same direction) so the ordering
// is total: rows that tie on the primary column keep a deterministic order
// across requests, which paginated queries need to avoid duplicates/gaps.
const concessionOrderBy: OrderByMap<
    Exclude<PublicConcessionSortColumn, "openedAt">,
    Prisma.ConcessionOrderByWithRelationInput[]
> = {
    publicationNumber: (dir) => [{ publicationNumber: dir }, { id: dir }],
    concessionName: (dir) => [{ concessionName: dir }, { id: dir }],
    status: (dir) => [{ status: dir }, { id: dir }],
};

// The concession-side visibility rule, applied to every row regardless of the
// user's filters: the concession has reached a post-publication status and its
// Lot ID has been minted.
const publicConcessionBaseWhere: Prisma.ConcessionWhereInput = {
    status: { in: [...publicConcessionStatuses] },
    publicationNumber: { not: null },
};

function buildConcedentNameFilter(
    concedentName: string,
): Prisma.ConcessionWhereInput {
    const match = containsInsensitive(concedentName);
    const profileMatches = {
        concedent: {
            OR: [{ concedentName: match }, { organizationName: match }],
        },
    } satisfies Prisma.OrganizationWhereInput;

    // The register shows the name the concession was granted under, while a
    // reader may know the concedent by its current profile name, so either
    // finds it. Every concedent of a joint concession granted it, so a search
    // for any one of them must find the concession.
    return {
        OR: [
            { concedentName: match },
            { organization: profileMatches },
            {
                jointConcedents: {
                    some: {
                        OR: [
                            { concedentName: match },
                            { organization: profileMatches },
                        ],
                    },
                },
            },
        ],
    };
}

function buildConcessionKindFilter(
    concessionKinds: readonly ConcessionKind[],
): Prisma.ConcessionWhereInput {
    const concedentTypes = concessionKinds.filter(
        (kind): kind is Exclude<ConcessionKind, typeof ConcessionKind.Joint> =>
            kind !== ConcessionKind.Joint,
    );

    const conditions: Prisma.ConcessionWhereInput[] = [];

    if (concessionKinds.includes(ConcessionKind.Joint)) {
        conditions.push({ jointConcedents: { some: {} } });
    }

    // A joint concession is presented as its own kind, so it must not also
    // answer to its primary concedent's type.
    if (concedentTypes.length) {
        conditions.push({
            jointConcedents: { none: {} },
            organization: {
                concedent: { concedentType: { in: [...concedentTypes] } },
            },
        });
    }

    return { OR: conditions };
}

// Each place of performance stores the municipality it lies in, not the
// district above it, so a district criterion is answered by the municipalities
// it contains. The nomenclature is the same one the write side validates
// against, so the expansion cannot drift from the stored values.
//
// Kept a criterion of its own rather than merged into the municipality list:
// every other criterion narrows the search, so a district and a municipality
// picked together must both hold. Merging them would widen it instead, turning
// "in Vratsa district AND in Sofia municipality" into "in either".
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
function buildPlacesOfPerformanceFilter(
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

function toDateRangeFilter(
    from: Date | undefined,
    to: Date | undefined,
): Prisma.DateTimeFilter {
    return {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
    };
}

// These columns hold calendar dates, and Prisma compares a date column with
// only the UTC date of the instant it is given: the Sofia midnight that opens
// "from 05.10" is 04.10 in UTC and would pull in the previous day. The day
// boundaries are therefore compared as the Bulgarian days they stand for.
function toCalendarDateRangeFilter(
    from: Date | undefined,
    to: Date | undefined,
): Prisma.DateTimeFilter {
    return toDateRangeFilter(
        from ? toCalendarDate(from) : undefined,
        to ? toCalendarDate(to) : undefined,
    );
}

// The register does not know the concessionaire, the places or the contract
// dates of a special-law concession — its law hides them and a stale value may
// remain in the column — so a criterion on any of them cannot match one
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
const notSpecialLawWhere: Prisma.ConcessionWhereInput = {
    law: { notIn: [...specialConcessionLaws] },
};

function filtersBySpecialLawHiddenData(
    criteria: PublicConcessionFilterCriteria,
): boolean {
    return Boolean(
        criteria.concessionaireName ||
            criteria.districtIds?.length ||
            criteria.municipalityIds?.length ||
            criteria.settlementIds?.length ||
            criteria.contractSignedFrom ||
            criteria.contractSignedTo ||
            criteria.contractStartsFrom ||
            criteria.contractStartsTo,
    );
}

function buildConcessionWhere(
    criteria: PublicConcessionFilterCriteria,
): Prisma.ConcessionWhereInput {
    const conditions: Prisma.ConcessionWhereInput[] = [
        publicConcessionBaseWhere,
    ];

    if (filtersBySpecialLawHiddenData(criteria)) {
        conditions.push(notSpecialLawWhere);
    }

    if (criteria.publicationNumber) {
        conditions.push({
            publicationNumber: containsInsensitive(criteria.publicationNumber),
        });
    }

    if (criteria.concessionName) {
        conditions.push({
            concessionName: containsInsensitive(criteria.concessionName),
        });
    }

    if (criteria.concedentName) {
        conditions.push(buildConcedentNameFilter(criteria.concedentName));
    }

    if (criteria.concessionaireName) {
        conditions.push({
            concessionaireName: containsInsensitive(
                criteria.concessionaireName,
            ),
        });
    }

    if (criteria.concessionKinds?.length) {
        conditions.push(buildConcessionKindFilter(criteria.concessionKinds));
    }

    if (criteria.subjectTypes?.length) {
        conditions.push({
            concessionSubjectType: { in: [...criteria.subjectTypes] },
        });
    }

    if (criteria.statuses?.length) {
        conditions.push({ status: { in: [...criteria.statuses] } });
    }

    if (criteria.districtIds?.length) {
        conditions.push(
            buildPlacesOfPerformanceFilter(
                toDistrictMunicipalityIds(criteria.districtIds).map(
                    (municipalityId) => ({ municipality: municipalityId }),
                ),
            ),
        );
    }

    if (criteria.municipalityIds?.length) {
        conditions.push(
            buildPlacesOfPerformanceFilter(
                criteria.municipalityIds.map((municipalityId) => ({
                    municipality: municipalityId,
                })),
            ),
        );
    }

    if (criteria.settlementIds?.length) {
        conditions.push(
            buildPlacesOfPerformanceFilter(
                criteria.settlementIds.map((settlementId) => ({
                    settlement: settlementId,
                })),
            ),
        );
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

    if (criteria.contractSignedFrom || criteria.contractSignedTo) {
        conditions.push({
            contractSignedOn: toCalendarDateRangeFilter(
                criteria.contractSignedFrom,
                criteria.contractSignedTo,
            ),
        });
    }

    if (criteria.contractStartsFrom || criteria.contractStartsTo) {
        conditions.push({
            contractStartsOn: toCalendarDateRangeFilter(
                criteria.contractStartsFrom,
                criteria.contractStartsTo,
            ),
        });
    }

    if (criteria.terminatedFrom || criteria.terminatedTo) {
        conditions.push({
            terminatedOn: toCalendarDateRangeFilter(
                criteria.terminatedFrom,
                criteria.terminatedTo,
            ),
        });
    }

    return { AND: conditions };
}

// Above the threshold a concession under Приложение № 4 publishes its internal
// Формуляр beside the TED award notice, both on the same date — the one case of
// two award notices on one concession (docs/adr/0023-zk-annex4-exception-
// concessions.md). The TED notice stands for the concession in the register.
// The pair is recognised by the sibling rather than by the threshold, because a
// migrated concession above the threshold carries the Формуляр alone and is
// listed by it.
const annex4FormularBesideTedNotice = {
    formKey: BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
    concession: {
        publications: {
            some: {
                ...publishedAwardNoticeWhere,
                formKey: {
                    not: BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
                },
            },
        },
    },
} satisfies Prisma.ConcessionPublicationWhereInput;

// The published award notice a public concession is listed by. The partial
// unique index allows one award notice per form key, and the Формуляр of a
// two-notice set is left out, so notices and public concessions correspond one
// to one and no concession can appear twice.
function buildNoticeWhere(
    criteria: PublicConcessionFilterCriteria,
): Prisma.ConcessionPublicationWhereInput {
    return {
        ...publishedAwardNoticeWhere,
        publishedAt: {
            not: null,
            ...toDateRangeFilter(criteria.openedFrom, criteria.openedTo),
        },
        NOT: annex4FormularBesideTedNotice,
    };
}

// A filter by opening date cannot match a concession that has no opening date,
// so such a filter leaves the concessions without a notice out entirely.
function buildWithoutNoticeWhere(
    criteria: PublicConcessionFilterCriteria,
): Prisma.ConcessionWhereInput | null {
    if (criteria.openedFrom || criteria.openedTo) {
        return null;
    }

    return {
        AND: [buildConcessionWhere(criteria), migratedWithoutNoticeWhere],
    };
}

const concessionSelect = {
    id: true,
    publicationNumber: true,
    concessionName: true,
    status: true,
    law: true,
    isAboveEuropeanThreshold: true,
    concessionSubjectType: true,
    objectShortDescription: true,
    placesOfPerformance: true,
    concessionaireName: true,
    contractSignedOn: true,
    contractStartsOn: true,
    terminatedOn: true,
    procedureId: true,
    procedurePublicationNumber: true,
    concedentName: true,
    organization: {
        select: {
            concedent: {
                select: { concedentType: true },
            },
        },
    },
    jointConcedents: {
        select: { concedentName: true },
        orderBy: { position: "asc" },
    },
} satisfies Prisma.ConcessionSelect;

type RegisterConcession = Prisma.ConcessionGetPayload<{
    select: typeof concessionSelect;
}>;

type RegisterBasicData = Pick<
    PublicConcessionRegisterItem,
    | "objectShortDescription"
    | "placesOfPerformance"
    | "concessionaireName"
    | "contractSignedOn"
    | "contractStartsOn"
>;

const specialLawRegisterBasicData: RegisterBasicData = {
    objectShortDescription: null,
    placesOfPerformance: [],
    concessionaireName: null,
    contractSignedOn: null,
    contractStartsOn: null,
};

// The law, never whether a column is null, decides that the hidden basic data
// of a special-law concession stays off the card and the export.
function registerBasicData(
    law: string,
    basicData: RegisterBasicData,
): RegisterBasicData {
    return isSpecialConcessionLaw(law)
        ? specialLawRegisterBasicData
        : basicData;
}

function toRegisterItem(
    concession: RegisterConcession,
    openedAt: Date | null,
): PublicConcessionRegisterItem {
    const concedentType = concession.organization.concedent?.concedentType;

    return {
        id: concession.id,
        // Non-null by the base visibility rule, which Prisma's generated type
        // cannot narrow.
        publicationNumber: concession.publicationNumber as string,
        concessionName: concession.concessionName,
        status: concession.status as PublicConcessionStatus,
        law: concession.law as PublicConcessionLaw,
        isAboveEuropeanThreshold: concession.isAboveEuropeanThreshold,
        concessionSubjectType:
            concession.concessionSubjectType as PublicConcessionSubjectType,
        isJointConcession: concession.jointConcedents.length > 0,
        concedentName: concession.concedentName,
        concedentType: (concedentType as ConcedentType) ?? null,
        jointConcedentNames: concession.jointConcedents.map(
            ({ concedentName }) => concedentName,
        ),
        ...registerBasicData(concession.law, {
            objectShortDescription: concession.objectShortDescription,
            placesOfPerformance:
                (concession.placesOfPerformance as
                    | PublicConcessionPlace[]
                    | null) ?? [],
            concessionaireName: concession.concessionaireName,
            contractSignedOn: concession.contractSignedOn,
            contractStartsOn: concession.contractStartsOn,
        }),
        terminatedOn: concession.terminatedOn,
        openedAt,
        // The snapshotted Lot ID is what the procedure is cited by, so a row
        // without one cannot link to it even when the relation is set.
        procedure:
            concession.procedureId !== null &&
            concession.procedurePublicationNumber !== null
                ? {
                      id: concession.procedureId,
                      publicationNumber: concession.procedurePublicationNumber,
                  }
                : null,
    };
}

interface RegisterSource {
    count(): Promise<number>;
    fetch(skip: number, take: number): Promise<PublicConcessionRegisterItem[]>;
}

// Ordered by opening date, the register is read from the published award
// notice: `publishedAt` is a scalar column only from that side — from
// `Concession` the publications are a to-many relation, which Prisma cannot
// order by. The concessions without a notice have no date to order by and
// follow every dated row in either direction, as a second segment of the same
// paging.
function buildOpeningDateOrderedSource(
    criteria: PublicConcessionFilterCriteria,
    order: SortDirection,
): RegisterSource {
    const database = getDatabaseClient();
    const noticeWhere: Prisma.ConcessionPublicationWhereInput = {
        ...buildNoticeWhere(criteria),
        concession: buildConcessionWhere(criteria),
    };
    const withoutNoticeWhere = buildWithoutNoticeWhere(criteria);

    return {
        async count() {
            const [noticeCount, withoutNoticeCount] = await Promise.all([
                database.concessionPublication.count({ where: noticeWhere }),
                withoutNoticeWhere
                    ? database.concession.count({ where: withoutNoticeWhere })
                    : 0,
            ]);

            return noticeCount + withoutNoticeCount;
        },

        async fetch(skip, take) {
            const notices = await database.concessionPublication.findMany({
                orderBy: [{ publishedAt: order }, { id: order }],
                skip,
                take,
                where: noticeWhere,
                select: {
                    publishedAt: true,
                    concession: { select: concessionSelect },
                },
            });
            const items = notices.map((notice) =>
                toRegisterItem(notice.concession, notice.publishedAt),
            );

            if (items.length === take || !withoutNoticeWhere) {
                return items;
            }

            // A partly filled page has run out of notices at skip + length; an
            // empty one says nothing of where they ended, so they are counted.
            const noticeCount =
                items.length > 0
                    ? skip + items.length
                    : await database.concessionPublication.count({
                          where: noticeWhere,
                      });
            const concessions = await database.concession.findMany({
                orderBy: concessionOrderBy.publicationNumber(order),
                skip: Math.max(0, skip - noticeCount),
                take: take - items.length,
                where: withoutNoticeWhere,
                select: concessionSelect,
            });

            return [
                ...items,
                ...concessions.map((concession) =>
                    toRegisterItem(concession, null),
                ),
            ];
        },
    };
}

function buildConcessionOrderedSource(
    criteria: PublicConcessionFilterCriteria,
    orderBy: Prisma.ConcessionOrderByWithRelationInput[],
): RegisterSource {
    const database = getDatabaseClient();
    const includesWithoutNotice = buildWithoutNoticeWhere(criteria) !== null;
    const where: Prisma.ConcessionWhereInput = {
        AND: [
            buildConcessionWhere(criteria),
            {
                OR: [
                    { publications: { some: buildNoticeWhere(criteria) } },
                    ...(includesWithoutNotice
                        ? [migratedWithoutNoticeWhere]
                        : []),
                ],
            },
        ],
    };

    return {
        count: () => database.concession.count({ where }),

        async fetch(skip, take) {
            const concessions = await database.concession.findMany({
                orderBy,
                skip,
                take,
                where,
                select: {
                    ...concessionSelect,
                    publications: {
                        where: publishedAwardNoticeWhere,
                        orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
                        select: { publishedAt: true },
                        take: 1,
                    },
                },
            });

            return concessions.map(({ publications, ...concession }) =>
                toRegisterItem(
                    concession,
                    publications[0]?.publishedAt ?? null,
                ),
            );
        },
    };
}

function buildRegisterSource(
    query: PublicConcessionRegisterQuery,
): RegisterSource {
    if (query.sortBy === undefined) {
        return buildOpeningDateOrderedSource(query, sortDirection.desc);
    }

    if (query.sortBy === "openedAt") {
        return buildOpeningDateOrderedSource(query, query.order);
    }

    return buildConcessionOrderedSource(
        query,
        concessionOrderBy[query.sortBy](query.order),
    );
}

export const publicConcessionRegisterReadOnlyRepository = {
    findAll(
        query: PublicConcessionRegisterQuery,
    ): Promise<PaginatedResult<PublicConcessionRegisterItem>> {
        const source = buildRegisterSource(query);

        return runPaginatedQuery(query, {
            countMatching: () => source.count(),
            fetchPage: (skip, take) => source.fetch(skip, take),
        });
    },

    /**
     * Reads the matching concessions as a single unpaginated block for export,
     * capped at `limit` rows so an unfiltered register cannot be pulled in
     * full.
     */
    findAllForExport(
        query: PublicConcessionRegisterQuery,
        limit: number,
    ): Promise<readonly PublicConcessionRegisterItem[]> {
        return buildRegisterSource(query).fetch(0, limit);
    },
};
