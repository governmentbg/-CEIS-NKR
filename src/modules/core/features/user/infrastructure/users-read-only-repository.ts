import "server-only";

import {
    type ListQueryParams,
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

export type UserListItem = {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
    organizationNames: string[];
    createdAt: Date;
    banned: boolean;
    bannedAt: Date | null;
};

/** Columns the users list can be sorted by (validated against URL input). */
export type UserSortColumn =
    | "name"
    | "email"
    | "createdAt"
    | "status"
    | "bannedAt";

// Maps a validated sort column to a Prisma orderBy fragment. "name" orders by
// first name (a single field; an exact multi-field name sort would need a
// computed column) and "status" orders by the `banned` flag. Ordering by
// organization name is intentionally absent: a user belongs to many
// organizations, which Prisma cannot order by across a to-many relation.
const userOrderBy: OrderByMap<
    UserSortColumn,
    Prisma.UserOrderByWithRelationInput
> = {
    name: (dir) => ({ firstName: dir }),
    email: (dir) => ({ email: dir }),
    createdAt: (dir) => ({ createdAt: dir }),
    status: (dir) => ({ banned: dir }),
    bannedAt: (dir) => ({ bannedAt: dir }),
};

// Matches the search term against the user's name and email, plus the name of
// any organization they belong to.
function buildUserSearchWhere(search: string): Prisma.UserWhereInput {
    const match = containsInsensitive(search);
    return {
        OR: [
            { firstName: match },
            { lastName: match },
            { email: match },
            { employees: { some: { organization: { name: match } } } },
        ],
    };
}

export const usersReadOnlyRepository = {
    async findImageDocumentId(userId: string): Promise<string | null> {
        const user = await getDatabaseClient().user.findUnique({
            select: { imageDocumentId: true },
            where: { id: userId },
        });

        return user?.imageDocumentId ?? null;
    },

    async findAll(
        query: ListQueryParams<UserSortColumn>,
    ): Promise<PaginatedResult<UserListItem>> {
        const { sortBy, order, search } = query;

        const where: Prisma.UserWhereInput = search
            ? buildUserSearchWhere(search)
            : {};

        const orderBy = resolveOrderBy(
            userOrderBy,
            { createdAt: "asc" },
            sortBy,
            order,
        );

        const database = getDatabaseClient();

        return runPaginatedQuery(query, {
            countMatching: () => database.user.count({ where }),
            fetchPage: async (skip, take) => {
                const users = await database.user.findMany({
                    orderBy,
                    skip,
                    take,
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        createdAt: true,
                        banned: true,
                        bannedAt: true,
                        employees: {
                            select: {
                                organization: {
                                    select: { name: true },
                                },
                            },
                        },
                    },
                    where,
                });

                return users.map((user) => ({
                    id: user.id,
                    firstName: user.firstName ?? null,
                    lastName: user.lastName ?? null,
                    email: user.email,
                    organizationNames: user.employees.map(
                        (e) => e.organization.name,
                    ),
                    createdAt: user.createdAt,
                    banned: user.banned,
                    bannedAt: user.bannedAt,
                }));
            },
        });
    },
};
