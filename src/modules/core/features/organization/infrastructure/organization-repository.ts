import "server-only";

import type { EmployeeStatus } from "@/building-blocks/domain/employee-status";
import { invitationStatus } from "@/building-blocks/domain/invitation-status";
import {
    deserializeNameHistory,
    serializeNameHistory,
    toChronologicalOrder,
} from "@/building-blocks/domain/name-history";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { Invitation } from "../domain/invitation";
import {
    Organization,
    type OrganizationMetadata,
} from "../domain/organization";

export const organizationRepository = {
    async create(organization: Organization): Promise<void> {
        await getDatabaseClient().organization.create({
            data: {
                id: organization.id,
                name: organization.name,
                slug: organization.slug,
                metadata: serializeOrganizationMetadata(organization.metadata),
                contactPersonEmail: organization.contactPersonEmail,
                organizationType: organization.organizationType,
                status: organization.status,
                nameHistory: serializeNameHistory(
                    toChronologicalOrder(organization.nameHistory),
                ),
            } satisfies OmitAuditFields<Prisma.OrganizationUncheckedCreateInput> as Prisma.OrganizationUncheckedCreateInput,
        });
    },

    async findById(organizationId: string): Promise<Organization | null> {
        const organization = await getDatabaseClient().organization.findUnique({
            where: {
                id: organizationId,
            },
        });

        if (!organization) {
            return null;
        }

        return new Organization({
            contactPersonEmail: organization.contactPersonEmail,
            createdAt: organization.createdAt,
            createdByUserId: organization.createdByUserId,
            id: organization.id,
            metadata: null,
            name: organization.name,
            organizationType: organization.organizationType,
            slug: organization.slug,
            status: organization.status,
            updatedAt: organization.updatedAt,
            updatedByUserId: organization.updatedByUserId,
            nameHistory: deserializeNameHistory(organization.nameHistory),
        });
    },

    async update(organization: Organization): Promise<void> {
        await getDatabaseClient().organization.update({
            data: {
                contactPersonEmail: organization.contactPersonEmail,
                name: organization.name,
                organizationType: organization.organizationType,
                status: organization.status,
                nameHistory: serializeNameHistory(
                    toChronologicalOrder(organization.nameHistory),
                ),
            },
            where: {
                id: organization.id,
            },
        });
    },

    async createInvitation(invitation: Invitation): Promise<void> {
        await getDatabaseClient().invitation.create({
            data: {
                id: invitation.id,
                email: invitation.email,
                inviterId: invitation.inviterId,
                organizationId: invitation.organizationId,
                role: invitation.role,
                status: invitation.status,
                expiresAt: invitation.expiresAt,
            } satisfies OmitAuditFields<Prisma.InvitationUncheckedCreateInput> as Prisma.InvitationUncheckedCreateInput,
        });
    },

    async findInvitationById(invitationId: string): Promise<Invitation | null> {
        const invitation = await getDatabaseClient().invitation.findUnique({
            where: {
                id: invitationId,
            },
        });

        return invitation ? new Invitation(invitation) : null;
    },

    async updatePendingInvitation(invitation: Invitation): Promise<boolean> {
        const { count } = await getDatabaseClient().invitation.updateMany({
            data: { status: invitation.status },
            where: {
                id: invitation.id,
                status: invitationStatus.pending,
            },
        });

        return count === 1;
    },

    async findEmployeeById(
        employeeId: string,
    ): Promise<{ id: string; organizationId: string; userId: string } | null> {
        return getDatabaseClient().employee.findUnique({
            select: {
                id: true,
                organizationId: true,
                userId: true,
            },
            where: {
                id: employeeId,
            },
        });
    },

    async updateEmployeeStatus(
        employeeId: string,
        status: EmployeeStatus,
    ): Promise<void> {
        await getDatabaseClient().employee.update({
            data: { status },
            where: { id: employeeId },
        });
    },

    async updateEmployeeRoles(
        employeeId: string,
        roles: string,
    ): Promise<void> {
        await getDatabaseClient().employee.update({
            data: { role: roles },
            where: { id: employeeId },
        });
    },
};

function serializeOrganizationMetadata(
    metadata: OrganizationMetadata,
): string | null {
    return metadata ? JSON.stringify(metadata) : null;
}
