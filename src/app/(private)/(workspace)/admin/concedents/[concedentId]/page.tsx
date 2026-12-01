import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { AdminConcedentTabs, ConcedentProfile } from "@/modules/core";

const manageConcedentsPermission = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.concedents.profile.title);
}

export default async function AdminConcedentProfilePage({
    params,
}: Readonly<{
    params: Promise<{ concedentId: string }>;
}>) {
    await authorizationService.requirePermissions({
        permissions: manageConcedentsPermission,
    });

    const { concedentId } = await params;

    return (
        <ConcedentProfile
            concedentId={concedentId}
            tabs={<AdminConcedentTabs concedentId={concedentId} />}
        />
    );
}
