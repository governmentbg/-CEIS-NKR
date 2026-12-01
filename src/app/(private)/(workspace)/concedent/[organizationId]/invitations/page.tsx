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

export default async function ConcedentInvitationsPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ organizationId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const [{ organizationId }, resolvedSearchParams] = await Promise.all([
        params,
        searchParams,
    ]);

    await authorizationService.requirePermissions({
        organizationId,
        permissions: viewInvitationsPermission,
    });

    return (
        <OrganizationInvitations
            organizationId={organizationId}
            searchParams={toSingleValueSearchParams(resolvedSearchParams)}
        />
    );
}
