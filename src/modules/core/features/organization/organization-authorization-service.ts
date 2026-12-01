import "server-only";

import { forbidden, notFound } from "next/navigation";

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    type AuthorizationPermissionSet,
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { organizationReadOnlyRepository } from "./infrastructure/organization-read-only-repository";

const manageAllConcedents = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

const updateEmployee = {
    employee: [authorizationPermissions.employee.update],
} as const;

const createInvitation = {
    invitation: [authorizationPermissions.invitation.create],
} as const;

const cancelInvitation = {
    invitation: [authorizationPermissions.invitation.cancel],
} as const;

// Acting inside the own organization is an organization scoped membership
// check. Reaching another organization is only ever a system administrator
// acting on a concedent through the global `concedents.manage_all` permission —
// a system administrator is never an employee of the concedent, so the
// organization scoped check could not pass for them anyway.
//
// The global permission covers concedents only: it is deliberately not accepted
// for a system organization, so it cannot be used to reach the employees or
// invitations of another system organization.
async function hasOrganizationMembershipPermissions(
    organizationId: string,
    permissions: AuthorizationPermissionSet,
): Promise<boolean> {
    const [organizationType, activeOrganization] = await Promise.all([
        organizationReadOnlyRepository.findOrganizationTypeById(organizationId),
        authorizationService.getRequiredCurrentActiveOrganization(),
    ]);

    if (!organizationType) {
        notFound();
    }

    if (activeOrganization.id === organizationId) {
        return authorizationService.hasPermissions({
            organizationId,
            permissions,
        });
    }

    return canManageConcedentOrganization(
        activeOrganization.type,
        organizationType,
    );
}

async function canManageConcedentOrganization(
    activeOrganizationType: OrganizationType,
    organizationType: OrganizationType,
): Promise<boolean> {
    if (
        activeOrganizationType !== OrganizationType.SystemAdmin ||
        organizationType !== OrganizationType.Concedent
    ) {
        return false;
    }

    return authorizationService.hasPermissions({
        permissions: manageAllConcedents,
    });
}

async function canManageEmployees(organizationId: string): Promise<boolean> {
    return hasOrganizationMembershipPermissions(organizationId, updateEmployee);
}

async function canCreateInvitations(organizationId: string): Promise<boolean> {
    return hasOrganizationMembershipPermissions(
        organizationId,
        createInvitation,
    );
}

async function canCancelInvitations(organizationId: string): Promise<boolean> {
    return hasOrganizationMembershipPermissions(
        organizationId,
        cancelInvitation,
    );
}

async function requireManageEmployees(organizationId: string): Promise<void> {
    if (!(await canManageEmployees(organizationId))) {
        forbidden();
    }
}

async function requireCreateInvitations(organizationId: string): Promise<void> {
    if (!(await canCreateInvitations(organizationId))) {
        forbidden();
    }
}

async function requireCancelInvitations(organizationId: string): Promise<void> {
    if (!(await canCancelInvitations(organizationId))) {
        forbidden();
    }
}

export const organizationAuthorizationService = {
    canCancelInvitations,
    canCreateInvitations,
    canManageEmployees,
    requireCancelInvitations,
    requireCreateInvitations,
    requireManageEmployees,
};
