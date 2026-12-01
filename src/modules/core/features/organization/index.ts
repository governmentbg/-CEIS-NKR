export { OrganizationType } from "@/building-blocks/domain/organization-type";
export { acceptOrganizationInvitationAction } from "./application/accept-organization-invitation/accept-organization-invitation.action";
export { organizationDomainEventHandlers } from "./application/domain-event-handlers";
export { getSystemGlobalAdministratorEmails } from "./application/get-system-global-administrator-emails/get-system-global-administrator-emails";
// Exposed so `updateConcedentAsAdminUseCase` (a sibling feature within the
// same `core` module) can rename the organization atomically, in the same
// transaction, when an admin edits the organization name from the concedent
// profile: `prepareOrganizationRename` loads and validates before that
// transaction opens, and `commitOrganizationRename` performs the write
// inside it. This is the *only* place `Organization.name` is ever written,
// so keep it that way rather than reaching for `organizationRepository`
// directly.
export {
    commitOrganizationRename,
    prepareOrganizationRename,
} from "./application/update-organization-profile/update-organization-profile";
export { getAvailableRoles } from "./components/available-roles";
export { OrganizationEmployees } from "./components/organization-employees";
export { OrganizationEmployeesTable } from "./components/organization-employees/organization-employees-table";
export { OrganizationInvitations } from "./components/organization-invitations";
export { OrganizationInvitationsTable } from "./components/organization-invitations/organization-invitations-table";
export { OrganizationSwitcher } from "./components/organization-switcher";
export { Invitation } from "./domain/invitation";
export { Organization } from "./domain/organization";
export { organizationReadOnlyRepository } from "./infrastructure/organization-read-only-repository";
