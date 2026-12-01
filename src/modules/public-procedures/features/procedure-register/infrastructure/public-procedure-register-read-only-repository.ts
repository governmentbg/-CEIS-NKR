import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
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
import type { Prisma } from "@/generated/prisma/client";
import type { ConcessionStatus } from "@/modules/concessions/contract";
import {
    ConcessionKind,
    type PublicConcessionSubjectType,
    type PublicProcedureBatchStatus,
    type PublicProcedureFilterCriteria,
    type PublicProcedureRegisterQuery,
    type PublicProcedureSortColumn,
    type PublicProcedureStatus,
    type PublicProcedureType,
    publicProcedureStatuses,
} from "../domain/public-procedure-register-query";
import type { PublicProcedureRegisterItem } from "./models/public-procedure-register-read-models";
import {
    publicBatchTimelineProceduresArgs,
    toPublicBatchTimelineProcedure,
} from "./public-batch-timeline-query";

// This module reads tables that other modules own (see the read-model module
// rules in docs/modular-monolith.md). The register presents one row per
// published procedure together with its concedent and the concession it
// produced, and assembling that from three separate module reads meant three
// round trips plus in-memory stitching — so the whole row is selected here in
// one query instead.

const concessionNoticeKind = "CONCESSION_NOTICE";
const publishedPublicationStatus = "published";
const signedTerminationDecisionStatus = "SIGNED";

const publishedNoticeWhere = {
    kind: concessionNoticeKind,
    status: publishedPublicationStatus,
    publishedAt: { not: null },
} satisfies Prisma.ProcedurePublicationWhereInput;

// The previous registry published an above-threshold procedure only in TED, so
// it was migrated without a national notice and never gains one; it stays
// public as it was in the old register (ADR migration-0006).
const migratedWithoutNoticeWhere: Prisma.ProcedureWhereInput = {
    isMigrated: true,
    publications: { none: publishedNoticeWhere },
};

// Each variant appends `id` as a secondary key (same direction) so the ordering
// is total: rows that tie on the primary column keep a deterministic order
// across requests, which paginated queries need to avoid duplicates/gaps.
const procedureOrderBy: OrderByMap<
    Exclude<PublicProcedureSortColumn, "noticePublishedAt">,
    Prisma.ProcedureOrderByWithRelationInput[]
> = {
    // The registry file number lives on the batch the procedure is entered in.
    publicationNumber: (dir) => [
        { batch: { publicationNumber: dir } },
        { id: dir },
    ],
    concessionName: (dir) => [{ concessionName: dir }, { id: dir }],
    status: (dir) => [{ status: dir }, { id: dir }],
};

// The procedure-side visibility rule, applied to every row regardless of the
// user's filters: the procedure has reached a post-publication status, and it is
// an original rather than an amendment working copy.
const publicProcedureBaseWhere: Prisma.ProcedureWhereInput = {
    amendmentOfProcedureId: null,
    status: { in: [...publicProcedureStatuses] },
};

function buildConcedentNameFilter(
    concedentName: string,
): Prisma.ProcedureWhereInput {
    const match = containsInsensitive(concedentName);
    const profileMatches = {
        concedent: {
            OR: [{ concedentName: match }, { organizationName: match }],
        },
    } satisfies Prisma.OrganizationWhereInput;

    // The register shows the name the procedure was run under, while a reader
    // may know the concedent by its current profile name, so either finds it.
    // Every concedent of a joint concession is a party to it, so a search for
    // any one of them must find the procedure.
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
): Prisma.ProcedureWhereInput {
    const concedentTypes = concessionKinds.filter(
        (kind): kind is Exclude<ConcessionKind, typeof ConcessionKind.Joint> =>
            kind !== ConcessionKind.Joint,
    );

    const conditions: Prisma.ProcedureWhereInput[] = [];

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

function toDateRangeFilter(
    from: Date | undefined,
    to: Date | undefined,
): Prisma.DateTimeFilter {
    return {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
    };
}

// A concession the register would not show must answer "no related concession":
// one without a publication number is still being prepared, and the row renders
// no link for it, so matching it as related would cite a concession the reader
// cannot see. That is why the negative side cannot be a plain `concession: null`.
function buildRelatedConcessionFilter(
    hasRelatedConcession: boolean,
): Prisma.ProcedureWhereInput {
    return hasRelatedConcession
        ? { concession: { publicationNumber: { not: null } } }
        : {
              OR: [
                  { concession: null },
                  { concession: { publicationNumber: null } },
              ],
          };
}

function buildProcedureWhere(
    criteria: PublicProcedureFilterCriteria,
): Prisma.ProcedureWhereInput {
    const conditions: Prisma.ProcedureWhereInput[] = [publicProcedureBaseWhere];

    if (criteria.publicationNumber) {
        conditions.push({
            batch: {
                publicationNumber: containsInsensitive(
                    criteria.publicationNumber,
                ),
            },
        });
    }

    if (criteria.batchStatus) {
        conditions.push({ batch: { status: criteria.batchStatus } });
    }

    if (criteria.concessionName) {
        conditions.push({
            concessionName: containsInsensitive(criteria.concessionName),
        });
    }

    if (criteria.concedentName) {
        conditions.push(buildConcedentNameFilter(criteria.concedentName));
    }

    if (criteria.concessionKinds?.length) {
        conditions.push(buildConcessionKindFilter(criteria.concessionKinds));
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

    if (criteria.statuses?.length) {
        conditions.push({ status: { in: [...criteria.statuses] } });
    }

    if (criteria.terminatedFrom || criteria.terminatedTo) {
        conditions.push({
            terminationDecision: {
                status: signedTerminationDecisionStatus,
                decisionDate: toDateRangeFilter(
                    criteria.terminatedFrom,
                    criteria.terminatedTo,
                ),
            },
        });
    }

    if (criteria.finishedFrom || criteria.finishedTo) {
        conditions.push({
            finishedAt: toDateRangeFilter(
                criteria.finishedFrom,
                criteria.finishedTo,
            ),
        });
    }

    if (criteria.suspendedFrom || criteria.suspendedTo) {
        conditions.push({
            suspendedAt: toDateRangeFilter(
                criteria.suspendedFrom,
                criteria.suspendedTo,
            ),
        });
    }

    if (criteria.resumedFrom || criteria.resumedTo) {
        conditions.push({
            resumptionAt: toDateRangeFilter(
                criteria.resumedFrom,
                criteria.resumedTo,
            ),
        });
    }

    if (criteria.hasRelatedConcession !== undefined) {
        conditions.push(
            buildRelatedConcessionFilter(criteria.hasRelatedConcession),
        );
    }

    return { AND: conditions };
}

function buildNoticeWhere(
    criteria: PublicProcedureFilterCriteria,
): Prisma.ProcedurePublicationWhereInput {
    return {
        ...publishedNoticeWhere,
        publishedAt: {
            not: null,
            ...(criteria.openedFrom ? { gte: criteria.openedFrom } : {}),
            ...(criteria.openedTo ? { lte: criteria.openedTo } : {}),
        },
    };
}

// A filter by notice date cannot match a procedure that has no notice date, so
// such a filter leaves the procedures without a notice out entirely.
function buildWithoutNoticeWhere(
    criteria: PublicProcedureFilterCriteria,
): Prisma.ProcedureWhereInput | null {
    if (criteria.openedFrom || criteria.openedTo) {
        return null;
    }

    return { AND: [buildProcedureWhere(criteria), migratedWithoutNoticeWhere] };
}

const procedureSelect = {
    id: true,
    batch: {
        select: {
            publicationNumber: true,
            status: true,
            procedures: publicBatchTimelineProceduresArgs,
        },
    },
    concessionName: true,
    isAboveEuropeanThreshold: true,
    status: true,
    procedureType: true,
    concessionSubjectType: true,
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
    terminationDecision: {
        select: {
            status: true,
            decisionDate: true,
        },
    },
    concession: {
        select: {
            id: true,
            publicationNumber: true,
            status: true,
        },
    },
} satisfies Prisma.ProcedureSelect;

type RegisterProcedure = Prisma.ProcedureGetPayload<{
    select: typeof procedureSelect;
}>;

function toRegisterItem(
    procedure: RegisterProcedure,
    noticePublishedAt: Date | null,
): PublicProcedureRegisterItem {
    const concedentType = procedure.organization.concedent?.concedentType;
    const concession = procedure.concession;
    const terminationDecision = procedure.terminationDecision;

    return {
        id: procedure.id,
        publicationNumber: procedure.batch?.publicationNumber ?? null,
        batchStatus:
            (procedure.batch?.status as PublicProcedureBatchStatus) ?? null,
        batchProcedures:
            procedure.batch?.procedures.map(toPublicBatchTimelineProcedure) ??
            [],
        concessionName: procedure.concessionName,
        isAboveEuropeanThreshold: procedure.isAboveEuropeanThreshold,
        status: procedure.status as PublicProcedureStatus,
        procedureType: procedure.procedureType as PublicProcedureType | null,
        concessionSubjectType:
            procedure.concessionSubjectType as PublicConcessionSubjectType | null,
        isJointConcession: procedure.jointConcedents.length > 0,
        concedentName: procedure.concedentName,
        concedentType: (concedentType as ConcedentType) ?? null,
        jointConcedentNames: procedure.jointConcedents.map(
            ({ concedentName }) => concedentName,
        ),
        noticePublishedAt,
        // A draft termination decision is not yet a final outcome, so only a
        // signed one is surfaced as the procedure's termination date.
        terminatedAt:
            terminationDecision?.status === signedTerminationDecisionStatus
                ? terminationDecision.decisionDate
                : null,
        // A concession only carries a publication number once it has been
        // opened, so this drops one that is still being prepared rather than
        // exposing it publicly.
        concession:
            concession?.publicationNumber != null
                ? {
                      id: concession.id,
                      publicationNumber: concession.publicationNumber,
                      status: concession.status as ConcessionStatus,
                  }
                : null,
    };
}

interface RegisterSource {
    count(): Promise<number>;
    fetch(skip: number, take: number): Promise<PublicProcedureRegisterItem[]>;
}

// Ordered by notice date, the register is read from the published notice: from
// `Procedure` the publications are a to-many relation, which Prisma cannot
// order by. A procedure has at most one concession notice (partial unique index
// on procedure_publication), so notices and procedures correspond one to one.
// The procedures without a notice have no date to order by and follow every
// dated row in either direction, as a second segment of the same paging.
function buildNoticeDateOrderedSource(
    criteria: PublicProcedureFilterCriteria,
    order: SortDirection,
): RegisterSource {
    const database = getDatabaseClient();
    const noticeWhere: Prisma.ProcedurePublicationWhereInput = {
        ...buildNoticeWhere(criteria),
        procedure: buildProcedureWhere(criteria),
    };
    const withoutNoticeWhere = buildWithoutNoticeWhere(criteria);

    return {
        async count() {
            const [noticeCount, withoutNoticeCount] = await Promise.all([
                database.procedurePublication.count({ where: noticeWhere }),
                withoutNoticeWhere
                    ? database.procedure.count({ where: withoutNoticeWhere })
                    : 0,
            ]);

            return noticeCount + withoutNoticeCount;
        },

        async fetch(skip, take) {
            const notices = await database.procedurePublication.findMany({
                orderBy: [{ publishedAt: order }, { id: order }],
                skip,
                take,
                where: noticeWhere,
                select: {
                    publishedAt: true,
                    procedure: { select: procedureSelect },
                },
            });
            const items = notices.map((notice) =>
                toRegisterItem(notice.procedure, notice.publishedAt),
            );

            if (items.length === take || !withoutNoticeWhere) {
                return items;
            }

            // A partly filled page has run out of notices at skip + length; an
            // empty one says nothing of where they ended, so they are counted.
            const noticeCount =
                items.length > 0
                    ? skip + items.length
                    : await database.procedurePublication.count({
                          where: noticeWhere,
                      });
            const procedures = await database.procedure.findMany({
                orderBy: procedureOrderBy.publicationNumber(order),
                skip: Math.max(0, skip - noticeCount),
                take: take - items.length,
                where: withoutNoticeWhere,
                select: procedureSelect,
            });

            return [
                ...items,
                ...procedures.map((procedure) =>
                    toRegisterItem(procedure, null),
                ),
            ];
        },
    };
}

function buildProcedureOrderedSource(
    criteria: PublicProcedureFilterCriteria,
    orderBy: Prisma.ProcedureOrderByWithRelationInput[],
): RegisterSource {
    const database = getDatabaseClient();
    const includesWithoutNotice = buildWithoutNoticeWhere(criteria) !== null;
    const where: Prisma.ProcedureWhereInput = {
        AND: [
            buildProcedureWhere(criteria),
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
        count: () => database.procedure.count({ where }),

        async fetch(skip, take) {
            const procedures = await database.procedure.findMany({
                orderBy,
                skip,
                take,
                where,
                select: {
                    ...procedureSelect,
                    publications: {
                        where: publishedNoticeWhere,
                        select: { publishedAt: true },
                        take: 1,
                    },
                },
            });

            return procedures.map(({ publications, ...procedure }) =>
                toRegisterItem(procedure, publications[0]?.publishedAt ?? null),
            );
        },
    };
}

function buildRegisterSource(
    query: PublicProcedureRegisterQuery,
): RegisterSource {
    if (query.sortBy === undefined) {
        return buildNoticeDateOrderedSource(query, sortDirection.desc);
    }

    if (query.sortBy === "noticePublishedAt") {
        return buildNoticeDateOrderedSource(query, query.order);
    }

    return buildProcedureOrderedSource(
        query,
        procedureOrderBy[query.sortBy](query.order),
    );
}

export const publicProcedureRegisterReadOnlyRepository = {
    findAll(
        query: PublicProcedureRegisterQuery,
    ): Promise<PaginatedResult<PublicProcedureRegisterItem>> {
        const source = buildRegisterSource(query);

        return runPaginatedQuery(query, {
            countMatching: () => source.count(),
            fetchPage: (skip, take) => source.fetch(skip, take),
        });
    },

    /**
     * Reads the matching procedures as a single unpaginated block for export,
     * capped at `limit` rows so an unfiltered register cannot be pulled in
     * full.
     */
    findAllForExport(
        query: PublicProcedureRegisterQuery,
        limit: number,
    ): Promise<readonly PublicProcedureRegisterItem[]> {
        return buildRegisterSource(query).fetch(0, limit);
    },
};
