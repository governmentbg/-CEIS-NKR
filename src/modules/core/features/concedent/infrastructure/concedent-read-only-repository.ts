import "server-only";

import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { employeeStatus } from "@/building-blocks/domain/employee-status";
import {
    buildNameHistoryTimeline,
    deserializeNameHistory,
} from "@/building-blocks/domain/name-history";
import {
    type OrganizationStatus,
    organizationStatus,
} from "@/building-blocks/domain/organization-status";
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
import type { ConcedentContactDetailsType } from "../domain/concedent-contact-details-type";
import type {
    ConcedentActiveEmployeesRow,
    ConcedentContactDetailsReadModel,
    ConcedentListItem,
    ConcedentListQuery,
    ConcedentProfileReadModel,
    ConcedentReadModel,
    ConcedentSortColumn,
} from "./models/concedent-read-models";

// Each variant appends `id` as a secondary key (same direction) so the ordering
// is total: rows that tie on the primary column keep a deterministic order
// across requests, which paginated queries need to avoid duplicates/gaps.
const concedentOrderBy: OrderByMap<
    ConcedentSortColumn,
    Prisma.ConcedentOrderByWithRelationInput[]
> = {
    concedentName: (dir) => [{ concedentName: dir }, { id: dir }],
    organizationName: (dir) => [{ organizationName: dir }, { id: dir }],
    concedentType: (dir) => [{ concedentType: dir }, { id: dir }],
    createdAt: (dir) => [{ createdAt: dir }, { id: dir }],
};

// Matches the search term against the concedent's own name and its
// organization name.
function buildConcedentSearchWhere(search: string): Prisma.ConcedentWhereInput {
    const match = containsInsensitive(search);
    return {
        OR: [{ concedentName: match }, { organizationName: match }],
    };
}

// Builds the combined filter for the list: free-text search and the type
// filter are independent, so they are intersected via AND when both apply.
function buildConcedentListWhere(
    search: string | undefined,
    types: readonly ConcedentType[] | undefined,
    statuses: readonly OrganizationStatus[] | undefined,
): Prisma.ConcedentWhereInput {
    const conditions: Prisma.ConcedentWhereInput[] = [];

    if (search) {
        conditions.push(buildConcedentSearchWhere(search));
    }

    if (types?.length) {
        // Prisma's `in` requires a mutable array; copy the readonly input.
        conditions.push({ concedentType: { in: [...types] } });
    }

    if (statuses?.length) {
        // Status lives on the related organization; filter through the relation.
        conditions.push({ organization: { status: { in: [...statuses] } } });
    }

    return conditions.length ? { AND: conditions } : {};
}

// Shared `select` for the profile loaders: core fields plus the contact-details
// relation. Kept as a const so the two entry points stay in sync.
const profileSelect = {
    id: true,
    organizationId: true,
    concedentType: true,
    organizationName: true,
    concedentName: true,
    nameHistory: true,
    createdAt: true,
    contactDetails: {
        select: {
            type: true,
            districtId: true,
            municipalityId: true,
            settlementId: true,
            nutsCode: true,
            postCode: true,
            address: true,
            email: true,
            websiteUrl: true,
            phoneNumber: true,
            faxNumber: true,
            serviceName: true,
        },
    },
    organization: {
        select: {
            nameHistory: true,
            createdAt: true,
        },
    },
} satisfies Prisma.ConcedentSelect;

type ConcedentProfileRow = Prisma.ConcedentGetPayload<{
    select: typeof profileSelect;
}>;

export const concedentReadOnlyRepository = {
    async findById(concedentId: string): Promise<ConcedentReadModel | null> {
        const concedent = await getDatabaseClient().concedent.findUnique({
            select: {
                id: true,
                organizationId: true,
                concedentType: true,
                organizationName: true,
                concedentName: true,
            },
            where: {
                id: concedentId,
            },
        });

        return concedent ? toReadModel(concedent) : null;
    },

    async findAll(
        query: ConcedentListQuery,
    ): Promise<PaginatedResult<ConcedentListItem>> {
        const { sortBy, order, search, types, statuses } = query;

        const where = buildConcedentListWhere(search, types, statuses);

        const orderBy = resolveOrderBy(
            concedentOrderBy,
            [{ concedentName: "asc" }, { id: "asc" }],
            sortBy,
            order,
        );

        return runPaginatedQuery(query, {
            countMatching: () => getDatabaseClient().concedent.count({ where }),
            fetchPage: async (skip, take) => {
                const concedents = await getDatabaseClient().concedent.findMany(
                    {
                        orderBy,
                        skip,
                        take,
                        select: {
                            id: true,
                            organizationId: true,
                            concedentName: true,
                            organizationName: true,
                            concedentType: true,
                            createdAt: true,
                            nameHistory: true,
                            organization: {
                                select: {
                                    status: true,
                                    nameHistory: true,
                                    createdAt: true,
                                },
                            },
                        },
                        where,
                    },
                );

                return concedents.map((concedent) => ({
                    id: concedent.id,
                    organizationId: concedent.organizationId,
                    concedentName: concedent.concedentName,
                    organizationName: concedent.organizationName,
                    concedentType: concedent.concedentType,
                    organizationStatus: concedent.organization.status,
                    createdAt: concedent.createdAt,
                    concedentNameHistory: buildNameHistoryTimeline(
                        concedent.concedentName,
                        concedent.createdAt,
                        deserializeNameHistory(concedent.nameHistory),
                    ),
                    organizationNameHistory: buildNameHistoryTimeline(
                        concedent.organizationName,
                        concedent.organization.createdAt,
                        deserializeNameHistory(
                            concedent.organization.nameHistory,
                        ),
                    ),
                }));
            },
        });
    },

    async findProfileById(
        concedentId: string,
    ): Promise<ConcedentProfileReadModel | null> {
        const concedent = await getDatabaseClient().concedent.findUnique({
            select: profileSelect,
            where: { id: concedentId },
        });

        return concedent ? toProfileReadModel(concedent) : null;
    },

    async findProfileByOrganizationId(
        organizationId: string,
    ): Promise<ConcedentProfileReadModel | null> {
        const concedent = await getDatabaseClient().concedent.findUnique({
            select: profileSelect,
            where: { organizationId },
        });

        return concedent ? toProfileReadModel(concedent) : null;
    },

    async findOrganizationNameAndTypeByOrganizationId(
        organizationId: string,
    ): Promise<{
        readonly organizationName: string;
        readonly concedentName: string;
        readonly concedentType: ConcedentType;
    } | null> {
        const concedent = await getDatabaseClient().concedent.findUnique({
            select: {
                organizationName: true,
                concedentName: true,
                concedentType: true,
            },
            where: { organizationId },
        });

        return concedent
            ? {
                  organizationName: concedent.organizationName,
                  concedentName: concedent.concedentName,
                  concedentType: concedent.concedentType,
              }
            : null;
    },

    async findActiveEmployeesByOrganizationIds(
        organizationIds: readonly string[],
    ): Promise<readonly ConcedentActiveEmployeesRow[]> {
        const concedents = await getDatabaseClient().concedent.findMany({
            select: {
                organizationId: true,
                organizationName: true,
                organization: {
                    select: {
                        status: true,
                        employees: {
                            select: {
                                role: true,
                                user: { select: { email: true } },
                            },
                            where: {
                                status: employeeStatus.active,
                                user: { banned: false },
                            },
                            orderBy: { user: { email: "asc" } },
                        },
                    },
                },
            },
            where: { organizationId: { in: [...organizationIds] } },
        });

        return concedents.map((concedent) => ({
            organizationId: concedent.organizationId,
            organizationName: concedent.organizationName,
            organizationStatus: concedent.organization.status,
            employees: concedent.organization.employees.map((employee) => ({
                email: employee.user.email,
                role: employee.role,
            })),
        }));
    },

    async findAllForPicker(): Promise<
        { readonly organizationId: string; readonly organizationName: string }[]
    > {
        return getDatabaseClient().concedent.findMany({
            select: { organizationId: true, organizationName: true },
            orderBy: { organizationName: "asc" },
        });
    },

    // AND-combines an optional name search with an optional type filter, so a
    // caller can resolve "concedents named X" and "concedents of type Y" as two
    // independent queries by supplying only one argument at a time.
    async findOrganizationIdsByNameAndType(
        name: string | undefined,
        types: readonly ConcedentType[] | undefined,
    ): Promise<string[]> {
        const conditions: Prisma.ConcedentWhereInput[] = [];

        if (name) {
            conditions.push(buildConcedentSearchWhere(name));
        }

        if (types?.length) {
            conditions.push({ concedentType: { in: [...types] } });
        }

        const concedents = await getDatabaseClient().concedent.findMany({
            where: conditions.length ? { AND: conditions } : {},
            select: { organizationId: true },
        });

        return concedents.map((concedent) => concedent.organizationId);
    },

    // Ordered by the displayed name, with `id` as the secondary key so two
    // concedents sharing a name keep a stable order across requests.
    async findActiveForJointSelection(excludeOrganizationId: string): Promise<
        {
            readonly organizationId: string;
            readonly organizationName: string;
            readonly concedentName: string;
            readonly concedentType: ConcedentType;
        }[]
    > {
        return getDatabaseClient().concedent.findMany({
            select: {
                organizationId: true,
                organizationName: true,
                concedentName: true,
                concedentType: true,
            },
            where: {
                organizationId: { not: excludeOrganizationId },
                organization: { status: organizationStatus.active },
            },
            orderBy: [{ concedentName: "asc" }, { id: "asc" }],
        });
    },
};

function toProfileReadModel(
    concedent: ConcedentProfileRow,
): ConcedentProfileReadModel {
    const byType = (
        type: ConcedentContactDetailsType,
    ): ConcedentContactDetailsReadModel | null =>
        concedent.contactDetails.find((details) => details.type === type) ??
        null;

    return {
        id: concedent.id,
        organizationId: concedent.organizationId,
        concedentType: concedent.concedentType,
        organizationName: concedent.organizationName,
        concedentName: concedent.concedentName,
        concedentContact: byType("concedent"),
        serviceContact: byType("service"),
        concedentNameHistory: buildNameHistoryTimeline(
            concedent.concedentName,
            concedent.createdAt,
            deserializeNameHistory(concedent.nameHistory),
        ),
        organizationNameHistory: buildNameHistoryTimeline(
            concedent.organizationName,
            concedent.organization.createdAt,
            deserializeNameHistory(concedent.organization.nameHistory),
        ),
    };
}

function toReadModel(concedent: {
    readonly id: string;
    readonly organizationId: string;
    readonly concedentType: ConcedentType;
    readonly organizationName: string;
    readonly concedentName: string;
}): ConcedentReadModel {
    return {
        id: concedent.id,
        organizationId: concedent.organizationId,
        concedentType: concedent.concedentType,
        organizationName: concedent.organizationName,
        concedentName: concedent.concedentName,
    };
}
