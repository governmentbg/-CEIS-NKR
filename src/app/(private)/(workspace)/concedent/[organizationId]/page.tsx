import { redirect } from "next/navigation";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getFirstVisibleWorkspaceUrl } from "@/components";

const viewDashboardPermission = {
    organization: [authorizationPermissions.organization.viewDashboard],
} as const;

export default async function ConcedentPage({
    params,
}: Readonly<{
    params: Promise<{ organizationId: string }>;
}>) {
    const { organizationId } = await params;

    await authorizationService.requirePermissions({
        organizationId,
        permissions: viewDashboardPermission,
    });

    const firstWorkspaceUrl = await getFirstVisibleWorkspaceUrl(organizationId);

    redirect(firstWorkspaceUrl ?? "/no-organization");
}
