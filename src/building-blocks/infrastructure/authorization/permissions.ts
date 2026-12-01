import { createAccessControl } from "better-auth/plugins/access";
import { OrganizationType } from "../../domain/organization-type";

const registryPermissions = {
    viewAudit: "view_audit",
} as const;

const organizationPermissions = {
    viewDashboard: "view_dashboard",
    delete: "delete",
} as const;

const employeePermissions = {
    create: "create",
    update: "update",
    delete: "delete",
} as const;

const invitationPermissions = {
    create: "create",
    cancel: "cancel",
} as const;

const concedentPermissions = {
    manage: "manage",
    manageAll: "manage_all",
    view: "view",
} as const;

const procedurePermissions = {
    manageAll: "manage_all",
    manage: "manage",
} as const;

const concessionPermissions = {
    manageAll: "manage_all",
    manage: "manage",
} as const;

const userPermissions = {
    list: "list",
    ban: "ban",
} as const;

const fileAndFolderPermissions = {
    manage: "manage",
    manageAll: "manage_all",
} as const;

const publicContentPermissions = {
    manageAll: "manage_all",
} as const;

const newsPermissions = {
    manageAll: "manage_all",
} as const;

const systemPagesPermissions = {
    manageAll: "manage_all",
} as const;

export const authorizationRoleNames = {
    systemGlobalAdministrator: "system_global_administrator",
    systemModerator: "system_moderator",
    organizationAdministrator: "organization_administrator",
    organizationOfficer: "organization_officer",
} as const;

// Better Auth stores a membership's roles as one comma-joined value.
export function splitRoleValue(role: string): string[] {
    return role
        .split(",")
        .map((roleName) => roleName.trim())
        .filter((roleName) => roleName.length > 0);
}

export const authorizationPermissions = {
    registry: registryPermissions,
    organization: organizationPermissions,
    employee: employeePermissions,
    invitation: invitationPermissions,
    concedents: concedentPermissions,
    procedures: procedurePermissions,
    concessions: concessionPermissions,
    user: userPermissions,
    fileAndFolder: fileAndFolderPermissions,
    publicContent: publicContentPermissions,
    news: newsPermissions,
    systemPages: systemPagesPermissions,
} as const;

const authorizationStatement = {
    organization: Object.values(organizationPermissions),
    member: Object.values(employeePermissions),
    invitation: Object.values(invitationPermissions),
    registry: Object.values(registryPermissions),
    concedents: Object.values(concedentPermissions),
    procedures: Object.values(procedurePermissions),
    concessions: Object.values(concessionPermissions),
    user: Object.values(userPermissions),
    fileAndFolder: Object.values(fileAndFolderPermissions),
    publicContent: Object.values(publicContentPermissions),
    news: Object.values(newsPermissions),
    systemPages: Object.values(systemPagesPermissions),
} as const;

export const authorizationAccessControl = createAccessControl(
    authorizationStatement,
);

const systemGlobalAdministratorRole = authorizationAccessControl.newRole({
    organization: [organizationPermissions.viewDashboard],
    member: [employeePermissions.create, employeePermissions.update],
    invitation: [invitationPermissions.create, invitationPermissions.cancel],
    registry: [registryPermissions.viewAudit],
    concedents: [concedentPermissions.manageAll],
    procedures: [procedurePermissions.manageAll],
    concessions: [concessionPermissions.manageAll],
    user: [userPermissions.list, userPermissions.ban],
    systemPages: [systemPagesPermissions.manageAll],
});

const systemModeratorRole = authorizationAccessControl.newRole({
    organization: [organizationPermissions.viewDashboard],
    fileAndFolder: [fileAndFolderPermissions.manageAll],
    publicContent: [publicContentPermissions.manageAll],
    news: [newsPermissions.manageAll],
});

const organizationAdministratorRole = authorizationAccessControl.newRole({
    organization: [organizationPermissions.viewDashboard],
    member: [employeePermissions.create, employeePermissions.update],
    invitation: [invitationPermissions.create, invitationPermissions.cancel],
    concedents: [concedentPermissions.manage, concedentPermissions.view],
});

const organizationOfficerRole = authorizationAccessControl.newRole({
    organization: [organizationPermissions.viewDashboard],
    concedents: [concedentPermissions.view],
    procedures: [procedurePermissions.manage],
    concessions: [concessionPermissions.manage],
    fileAndFolder: [fileAndFolderPermissions.manage],
});

export const authorizationRoles = {
    [authorizationRoleNames.systemGlobalAdministrator]:
        systemGlobalAdministratorRole,
    [authorizationRoleNames.systemModerator]: systemModeratorRole,
    [authorizationRoleNames.organizationAdministrator]:
        organizationAdministratorRole,
    [authorizationRoleNames.organizationOfficer]: organizationOfficerRole,
};

export const roleNamesByOrganizationType = {
    [OrganizationType.SystemAdmin]: {
        systemGlobalAdministrator:
            authorizationRoleNames.systemGlobalAdministrator,
        systemModerator: authorizationRoleNames.systemModerator,
    },
    [OrganizationType.Concedent]: {
        organizationAdministrator:
            authorizationRoleNames.organizationAdministrator,
        organizationOfficer: authorizationRoleNames.organizationOfficer,
    },
} as const;

type AuthorizationPermission =
    (typeof registryPermissions)[keyof typeof registryPermissions];

type OrganizationPermission =
    (typeof organizationPermissions)[keyof typeof organizationPermissions];

type EmployeePermission =
    (typeof employeePermissions)[keyof typeof employeePermissions];

type InvitationPermission =
    (typeof invitationPermissions)[keyof typeof invitationPermissions];

type ConcedentPermission =
    (typeof concedentPermissions)[keyof typeof concedentPermissions];

type ProcedurePermission =
    (typeof procedurePermissions)[keyof typeof procedurePermissions];

type ConcessionPermission =
    (typeof concessionPermissions)[keyof typeof concessionPermissions];

type UserPermission = (typeof userPermissions)[keyof typeof userPermissions];

type FileAndFolderPermission =
    (typeof fileAndFolderPermissions)[keyof typeof fileAndFolderPermissions];

type PublicContentPermission =
    (typeof publicContentPermissions)[keyof typeof publicContentPermissions];

type NewsPermission = (typeof newsPermissions)[keyof typeof newsPermissions];

type SystemPagesPermission =
    (typeof systemPagesPermissions)[keyof typeof systemPagesPermissions];

export type AuthorizationPermissionSet = Partial<{
    organization: readonly OrganizationPermission[];
    employee: readonly EmployeePermission[];
    invitation: readonly InvitationPermission[];
    registry: readonly AuthorizationPermission[];
    concedents: readonly ConcedentPermission[];
    procedures: readonly ProcedurePermission[];
    concessions: readonly ConcessionPermission[];
    user: readonly UserPermission[];
    fileAndFolder: readonly FileAndFolderPermission[];
    publicContent: readonly PublicContentPermission[];
    news: readonly NewsPermission[];
    systemPages: readonly SystemPagesPermission[];
}>;
