import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { AdminConcedentInvitations } from "@/modules/core";

const manageConcedentsPermission = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.organizationProfile.invitationsTitle);
}

export default async function AdminConcedentInvitationsPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ concedentId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: manageConcedentsPermission,
    });

    const [{ concedentId }, resolvedSearchParams] = await Promise.all([
        params,
        searchParams,
    ]);

    return (
        <AdminConcedentInvitations
            concedentId={concedentId}
            searchParams={toSingleValueSearchParams(resolvedSearchParams)}
        />
    );
}
