import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { ConcedentProfile } from "@/modules/core";

export function generateMetadata() {
    return buildPageMetadata(str.core.concedents.profile.title);
}

export default async function ConcedentProfilePage({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string }>;
}>) {
    const { organizationId } = await params;

    await authorizationService.requirePermissions({
        organizationId,
        permissions: {
            concedents: [authorizationPermissions.concedents.view],
        },
    });

    return <ConcedentProfile organizationId={organizationId} />;
}
