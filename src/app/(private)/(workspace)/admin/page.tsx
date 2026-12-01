import { redirect } from "next/navigation";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getFirstVisibleWorkspaceUrl } from "@/components";

const viewDashboardPermission = {
    organization: [authorizationPermissions.organization.viewDashboard],
} as const;

export default async function AdminPage() {
    await authorizationService.requirePermissions({
        permissions: viewDashboardPermission,
    });

    const firstWorkspaceUrl = await getFirstVisibleWorkspaceUrl();

    redirect(firstWorkspaceUrl ?? "/no-organization");
}
