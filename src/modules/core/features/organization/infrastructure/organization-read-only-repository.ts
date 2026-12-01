import "server-only";

import { employeeStatus } from "@/building-blocks/domain/employee-status";
import {
    buildNameHistoryTimeline,
    deserializeNameHistory,
} from "@/building-blocks/domain/name-history";
import { organizationStatus } from "@/building-blocks/domain/organization-status";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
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
import { Invitation } from "../domain/invitation";
import type {
    InvitationDetails,
    InvitationEmailDetails,
    OrganizationEmployeeListItem,
    OrganizationInvitationListItem,
    OrganizationProfileDetails,
    OrganizationSwitcherOption,
    SystemAdminEmployeeRow,
} from "./models";

/** Columns the employees list can be sorted by (validated against URL input). */
export type EmployeeSortColumn = "name" | "email" | "createdAt";

// Maps a validated sort column to a Prisma orderBy fragment. "name" orders by
// the related user's first name (a single nested field; an exact multi-field
// name sort would need a computed column).
const employeeOrderBy: OrderByMap<
    EmployeeSortColumn,
    Prisma.EmployeeOrderByWithRelationInput
> = {
    name: (dir) => ({ user: { firstName: dir } }),
    email: (dir) => ({ user: { email: dir } }),
    createdAt: (dir) => ({ createdAt: dir }),
};

// Matches the search term against the related user's name and email.
function buildEmployeeSearchWhere(search: string): Prisma.EmployeeWhereInput {
    const match = containsInsensitive(search);
    return {
        user: {
            OR: [{ email: match }, { firstName: match }, { lastName: match }],
        },
    };
}

/** Columns the invitations list can be sorted by (validated against URL input). */
export type InvitationSortColumn = "email" | "createdAt" | "expiresAt";

// Maps a validated sort column to a Prisma orderBy fragment.
const invitationOrderBy: OrderByMap<
    InvitationSortColumn,
    Prisma.InvitationOrderByWithRelationInput
> = {
    email: (dir) => ({ email: dir }),
    createdAt: (dir) => ({ createdAt: dir }),
    expiresAt: (dir) => ({ expiresAt: dir }),
};

export const organizationReadOnlyRepository = {
    async findEmployeesByOrganizationId(
        organizationId: string,
        query: ListQueryParams<EmployeeSortColumn>,
    ): Promise<PaginatedResult<OrganizationEmployeeListItem>> {
        const { sortBy, order, search } = query;

        const where: Prisma.EmployeeWhereInput = {
            organizationId,
            ...(search ? buildEmployeeSearchWhere(search) : {}),
        };

        const orderBy = resolveOrderBy(
            employeeOrderBy,
            { createdAt: "asc" },
            sortBy,
            order,
        );

        const database = getDatabaseClient();

        return runPaginatedQuery(query, {
            countMatching: () => database.employee.count({ where }),
            fetchPage: async (skip, take) => {
                const employees = await database.employee.findMany({
                    orderBy,
                    skip,
                    take,
                    select: {
                        createdAt: true,
                        id: true,
                        role: true,
                        status: true,
                        userId: true,
                        user: {
                            select: {
                                email: true,
                                firstName: true,
                                lastName: true,
                            },
                        },
                    },
                    where,
                });

                return employees.map((employee) => ({
                    createdAt: employee.createdAt,
                    email: employee.user.email,
                    firstName: employee.user.firstName,
                    id: employee.id,
                    lastName: employee.user.lastName,
                    role: employee.role,
                    status: employee.status,
                    userId: employee.userId,
                }));
            },
        });
    },

    async findPendingInvitationsByOrganizationId(
        organizationId: string,
        query: ListQueryParams<InvitationSortColumn>,
    ): Promise<PaginatedResult<OrganizationInvitationListItem>> {
        const { sortBy, order, search } = query;

        const where: Prisma.InvitationWhereInput = {
            organizationId,
            status: "pending",
            expiresAt: { gte: new Date() },
            ...(search ? { email: containsInsensitive(search) } : {}),
        };

        const orderBy = resolveOrderBy(
            invitationOrderBy,
            { createdAt: "desc" },
            sortBy,
            order,
        );

        const database = getDatabaseClient();

        return runPaginatedQuery(query, {
            countMatching: () => database.invitation.count({ where }),
            fetchPage: (skip, take) =>
                database.invitation.findMany({
                    orderBy,
                    skip,
                    take,
                    select: {
                        createdAt: true,
                        email: true,
                        expiresAt: true,
                        id: true,
                        role: true,
                        status: true,
                    },
                    where,
                }),
        });
    },

    async findProfileById(
        organizationId: string,
    ): Promise<OrganizationProfileDetails | null> {
        const organization = await getDatabaseClient().organization.findUnique({
            select: {
                id: true,
                name: true,
                nameHistory: true,
                createdAt: true,
            },
            where: {
                id: organizationId,
            },
        });

        if (!organization) {
            return null;
        }

        return {
            id: organization.id,
            name: organization.name,
            nameHistory: buildNameHistoryTimeline(
                organization.name,
                organization.createdAt,
                deserializeNameHistory(organization.nameHistory),
            ),
        };
    },

    async findOrganizationTypeById(
        organizationId: string,
    ): Promise<OrganizationType | null> {
        const organization = await getDatabaseClient().organization.findUnique({
            select: {
                organizationType: true,
            },
            where: {
                id: organizationId,
            },
        });

        return organization
            ? toOrganizationType(organization.organizationType)
            : null;
    },

    async findOrganizationSwitcherOptionsByUserId(
        userId: string,
    ): Promise<OrganizationSwitcherOption[]> {
        const employees = await getDatabaseClient().employee.findMany({
            orderBy: {
                createdAt: "asc",
            },
            select: {
                organization: {
                    select: {
                        id: true,
                        name: true,
                        organizationType: true,
                    },
                },
            },
            where: {
                userId,
                status: employeeStatus.active,
            },
        });

        return employees.map((employee) => ({
            ...employee.organization,
            organizationType: toOrganizationType(
                employee.organization.organizationType,
            ),
        }));
    },

    async findActiveSystemAdminEmployees(): Promise<
        readonly SystemAdminEmployeeRow[]
    > {
        const employees = await getDatabaseClient().employee.findMany({
            select: {
                role: true,
                user: { select: { email: true } },
            },
            where: {
                status: employeeStatus.active,
                organization: {
                    organizationType: OrganizationType.SystemAdmin,
                    status: organizationStatus.active,
                },
                user: { banned: false },
            },
        });

        return employees.map((employee) => ({
            email: employee.user.email,
            role: employee.role,
        }));
    },

    async findInvitationEmailDetailsById(
        invitationId: string,
    ): Promise<InvitationEmailDetails | null> {
        const invitation = await getDatabaseClient().invitation.findUnique({
            select: {
                email: true,
                id: true,
                organization: {
                    select: {
                        name: true,
                    },
                },
            },
            where: {
                id: invitationId,
            },
        });

        if (!invitation) {
            return null;
        }

        return {
            email: invitation.email,
            id: invitation.id,
            organizationName: invitation.organization.name,
        };
    },

    async isUserAlreadyEmployee(userId: string): Promise<boolean> {
        const employee = await getDatabaseClient().employee.findFirst({
            select: { id: true },
            where: { userId },
        });
        return employee !== null;
    },

    async isEmailAlreadyEmployee(email: string): Promise<boolean> {
        const employee = await getDatabaseClient().employee.findFirst({
            select: { id: true },
            where: { user: { email } },
        });
        return employee !== null;
    },

    async hasValidInvitation(
        email: string,
        organizationId: string,
    ): Promise<boolean> {
        const invitation = await getDatabaseClient().invitation.findFirst({
            select: { id: true },
            where: {
                email,
                organizationId,
                status: "pending",
                expiresAt: { gte: new Date() },
            },
        });
        return invitation !== null;
    },

    async findInvitationById(
        invitationId: string,
    ): Promise<InvitationDetails | null> {
        const invitation = await getDatabaseClient().invitation.findUnique({
            select: {
                createdAt: true,
                createdByUserId: true,
                email: true,
                expiresAt: true,
                id: true,
                inviterId: true,
                organization: {
                    select: {
                        name: true,
                    },
                },
                organizationId: true,
                role: true,
                status: true,
                updatedAt: true,
                updatedByUserId: true,
            },
            where: {
                id: invitationId,
            },
        });

        if (!invitation) {
            return null;
        }

        return {
            invitation: new Invitation({
                createdAt: invitation.createdAt,
                createdByUserId: invitation.createdByUserId,
                email: invitation.email,
                expiresAt: invitation.expiresAt,
                id: invitation.id,
                inviterId: invitation.inviterId,
                organizationId: invitation.organizationId,
                role: invitation.role,
                status: invitation.status,
                updatedAt: invitation.updatedAt,
                updatedByUserId: invitation.updatedByUserId,
            }),
            organizationName: invitation.organization.name,
        };
    },
};

function toOrganizationType(value: string): OrganizationType {
    switch (value) {
        case OrganizationType.SystemAdmin:
            return OrganizationType.SystemAdmin;
        case OrganizationType.Concedent:
            return OrganizationType.Concedent;
        default:
            throw new Error(
                `Unknown organization type returned by database: ${value}`,
            );
    }
}
