import { featureFlags } from "@/building-blocks/application/feature-flags";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { setActiveOrganizationAction } from "../application/set-active-organization/set-active-organization.action";
import { organizationReadOnlyRepository } from "../infrastructure/organization-read-only-repository";
import { OrganizationSwitcherClient } from "./organization-switcher-client";

export async function OrganizationSwitcher() {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    const [t, organizations] = await Promise.all([
        getTranslator(),
        organizationReadOnlyRepository.findOrganizationSwitcherOptionsByUserId(
            currentUser.id,
        ),
    ]);

    const activeOrganization = organizations.find(
        (organization) => organization.id === currentUser.activeOrganizationId,
    );

    if (organizations.length === 0 || !activeOrganization) {
        return null;
    }

    const visibleOrganizations =
        featureFlags.canParticipateInMultipleOrganizations
            ? organizations
            : [activeOrganization];

    return (
        <OrganizationSwitcherClient
            action={setActiveOrganizationAction}
            activeOrganizationId={activeOrganization.id}
            labels={{
                currentOrganization: t(
                    str.core.workspaces.organizationSwitcher
                        .currentOrganization,
                ),
                label: t(str.core.workspaces.organizationSwitcher.label),
                switchFailed: t(
                    str.core.workspaces.organizationSwitcher.switchFailed,
                ),
            }}
            organizations={visibleOrganizations.map((organization) => ({
                id: organization.id,
                name: organization.name,
                organizationType: organization.organizationType,
                organizationTypeLabel: t(
                    getOrganizationTypeKeyword(organization.organizationType),
                ),
            }))}
        />
    );
}

function getOrganizationTypeKeyword(organizationType: OrganizationType) {
    switch (organizationType) {
        case OrganizationType.SystemAdmin:
            return str.core.workspaces.organizationTypes.systemAdmin;
        case OrganizationType.Concedent:
            return str.core.workspaces.organizationTypes.concedent;
    }
}
