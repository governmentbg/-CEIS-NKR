import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { OrganizationInvitations } from "@/modules/core";

const viewInvitationsPermission = {
    invitation: [authorizationPermissions.invitation.create],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.organizationProfile.invitationsTitle);
}

export default async function AdminInvitationsPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: viewInvitationsPermission,
    });

    const [{ id }, resolvedSearchParams] = await Promise.all([
        authorizationService.getRequiredCurrentActiveOrganization(),
        searchParams,
    ]);

    return (
        <OrganizationInvitations
            organizationId={id}
            searchParams={toSingleValueSearchParams(resolvedSearchParams)}
        />
    );
}
