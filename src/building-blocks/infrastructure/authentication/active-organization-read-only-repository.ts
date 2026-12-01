import "server-only";

import { employeeStatus } from "../../domain/employee-status";
import {
    type OrganizationStatus,
    organizationStatus,
} from "../../domain/organization-status";
import { getDatabaseClient } from "../database";

export const activeOrganizationReadOnlyRepository = {
    async findInitialActiveOrganization(userId: string): Promise<{
        id: string;
        organizationType: string;
    } | null> {
        const employee = await getDatabaseClient().employee.findFirst({
            orderBy: {
                createdAt: "asc",
            },
            select: {
                organization: {
                    select: {
                        id: true,
                        organizationType: true,
                    },
                },
            },
            where: {
                userId,
                status: employeeStatus.active,
                organization: {
                    status: organizationStatus.active,
                },
            },
        });

        return employee?.organization ?? null;
    },
    async findOrganizationTypeById(
        organizationId: string,
    ): Promise<string | null> {
        const organization = await getDatabaseClient().organization.findUnique({
            select: {
                organizationType: true,
            },
            where: {
                id: organizationId,
            },
        });

        return organization?.organizationType ?? null;
    },
    async findOrganizationStatusById(
        organizationId: string,
    ): Promise<OrganizationStatus | null> {
        const organization = await getDatabaseClient().organization.findUnique({
            select: {
                status: true,
            },
            where: {
                id: organizationId,
            },
        });

        return (organization?.status as OrganizationStatus) ?? null;
    },
};
