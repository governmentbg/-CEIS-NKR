import "server-only";

import type {
    ApplicationLogContext,
    ApplicationLogModuleType,
    ApplicationLogOperationType,
} from "@/building-blocks/application-log";
import {
    type ListQueryParams,
    type PaginatedResult,
    runPaginatedQuery,
    type SortDirection,
} from "@/building-blocks/domain/pagination";
import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import {
    type ApplicationLogSearchScope,
    type ApplicationLogSortColumn,
    applicationLogSearchScope,
} from "../domain/application-log-search";

export type ApplicationLogListItem = {
    readonly id: string;
    readonly moduleType: ApplicationLogModuleType;
    readonly operationType: ApplicationLogOperationType;
    readonly createdByUserId: string;
    readonly createdByUserName: string | null;
    readonly createdByUserEmail: string | null;
    readonly context: ApplicationLogContext | null;
    readonly ipAddress: string | null;
    readonly createdAt: Date;
};

export type ApplicationLogListFilters = {
    readonly searchScope: ApplicationLogSearchScope;
    readonly moduleType?: ApplicationLogModuleType;
    readonly operationType?: ApplicationLogOperationType;
    /** Inclusive lower bound, already resolved to a registry-time instant. */
    readonly createdFrom?: Date;
    /** Inclusive upper bound, already resolved to a registry-time instant. */
    readonly createdTo?: Date;
};

export type ApplicationLogListQuery =
    ListQueryParams<ApplicationLogSortColumn> & ApplicationLogListFilters;

type ApplicationLogRow = {
    id: string;
    moduleType: ApplicationLogModuleType;
    operationType: ApplicationLogOperationType;
    createdByUserId: string;
    createdAt: Date;
    context: unknown;
    ipAddress: string | null;
    firstName: string | null;
    middleName: string | null;
    lastName: string | null;
    email: string | null;
};

// The log deliberately carries no foreign key to `user`, so that entries stay
// intact independently of the accounts they reference. Reading the actor's name
// and searching by it therefore need an explicit outer join, which Prisma's
// model API cannot express without a relation — hence the raw statement. Every
// value below is bound as a query parameter; the only interpolated fragments
// (sort column and direction) come from closed whitelists.
const logSource = Prisma.sql`
    FROM "application_log_entry" l
    LEFT JOIN "user" u ON u."id" = l."createdByUserId"
`;

const orderDirections: Record<SortDirection, Prisma.Sql> = {
    asc: Prisma.raw("ASC"),
    desc: Prisma.raw("DESC"),
};

function buildOrderBy(
    sortBy: ApplicationLogSortColumn | undefined,
    order: SortDirection,
): Prisma.Sql {
    const direction = orderDirections[order];

    switch (sortBy) {
        case "name":
            return Prisma.sql`u."firstName" ${direction}, u."lastName" ${direction}, l."id" ${direction}`;
        case "email":
            return Prisma.sql`u."email" ${direction}, l."id" ${direction}`;
        case "ipAddress":
            return Prisma.sql`l."ipAddress" ${direction}, l."id" ${direction}`;
        case "createdAt":
            return Prisma.sql`l."createdAt" ${direction}, l."id" ${direction}`;
        default:
            // Newest first: an audit trail is read from its most recent entry.
            return Prisma.sql`l."createdAt" DESC, l."id" DESC`;
    }
}

function buildWhere(query: ApplicationLogListQuery): Prisma.Sql {
    const conditions: Prisma.Sql[] = [];

    if (query.moduleType) {
        conditions.push(
            Prisma.sql`l."moduleType" = ${query.moduleType}::"ApplicationLogModuleType"`,
        );
    }
    if (query.operationType) {
        conditions.push(
            Prisma.sql`l."operationType" = ${query.operationType}::"ApplicationLogOperationType"`,
        );
    }
    if (query.createdFrom) {
        conditions.push(Prisma.sql`l."createdAt" >= ${query.createdFrom}`);
    }
    if (query.createdTo) {
        conditions.push(Prisma.sql`l."createdAt" <= ${query.createdTo}`);
    }

    const searchCondition = buildSearchCondition(
        query.search,
        query.searchScope,
    );
    if (searchCondition) {
        conditions.push(searchCondition);
    }

    return conditions.length
        ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
        : Prisma.empty;
}

function buildSearchCondition(
    search: string | undefined,
    scope: ApplicationLogSearchScope,
): Prisma.Sql | null {
    if (!search) {
        return null;
    }

    const pattern = `%${escapeLikePattern(search)}%`;

    switch (scope) {
        case applicationLogSearchScope.context:
            return Prisma.sql`l."context"::text ILIKE ${pattern}`;
        case applicationLogSearchScope.ipAddress:
            return Prisma.sql`l."ipAddress" ILIKE ${pattern}`;
        case applicationLogSearchScope.user:
            return Prisma.sql`(
                u."email" ILIKE ${pattern}
                OR concat_ws(' ', u."firstName", u."middleName", u."lastName") ILIKE ${pattern}
            )`;
    }
}

// `%` and `_` are ILIKE wildcards and `\` is its escape character, so a term
// containing them must be neutralized or it would silently widen the match.
function escapeLikePattern(value: string): string {
    return value.replaceAll(/[\\%_]/g, (character) => `\\${character}`);
}

function toListItem(row: ApplicationLogRow): ApplicationLogListItem {
    const fullName = [row.firstName, row.middleName, row.lastName]
        .filter((part): part is string => Boolean(part?.trim()))
        .join(" ");

    return {
        id: row.id,
        moduleType: row.moduleType,
        operationType: row.operationType,
        createdByUserId: row.createdByUserId,
        createdByUserName: fullName || null,
        createdByUserEmail: row.email,
        context: toApplicationLogContext(row.context),
        ipAddress: row.ipAddress,
        createdAt: row.createdAt,
    };
}

function toApplicationLogContext(value: unknown): ApplicationLogContext | null {
    return value !== null && typeof value === "object" && !Array.isArray(value)
        ? (value as ApplicationLogContext)
        : null;
}

async function fetchRows(
    query: ApplicationLogListQuery,
    skip: number,
    take: number,
): Promise<readonly ApplicationLogListItem[]> {
    const rows = await getDatabaseClient().$queryRaw<ApplicationLogRow[]>`
        SELECT
            l."id",
            l."moduleType",
            l."operationType",
            l."createdByUserId",
            l."createdAt",
            l."context",
            l."ipAddress",
            u."firstName",
            u."middleName",
            u."lastName",
            u."email"
        ${logSource}
        ${buildWhere(query)}
        ORDER BY ${buildOrderBy(query.sortBy, query.order)}
        LIMIT ${take} OFFSET ${skip}
    `;

    return rows.map(toListItem);
}

export const applicationLogReadOnlyRepository = {
    async findAll(
        query: ApplicationLogListQuery,
    ): Promise<PaginatedResult<ApplicationLogListItem>> {
        return runPaginatedQuery(query, {
            countMatching: async () => {
                const rows = await getDatabaseClient().$queryRaw<
                    { count: number }[]
                >`
                    SELECT COUNT(*)::int AS "count"
                    ${logSource}
                    ${buildWhere(query)}
                `;

                return rows[0]?.count ?? 0;
            },
            fetchPage: (skip, take) => fetchRows(query, skip, take),
        });
    },

    /**
     * Reads the matching entries as a single unpaginated block for export,
     * capped at `limit` rows so an unfiltered log cannot be pulled in full.
     */
    async findAllForExport(
        query: ApplicationLogListQuery,
        limit: number,
    ): Promise<readonly ApplicationLogListItem[]> {
        return fetchRows(query, 0, limit);
    },
};
