import {
    OrganizationType,
    requireCurrentOrganizationWorkspace,
} from "@/modules/core";

export const dynamic = "force-dynamic";

export default async function AdminWorkspaceLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    await requireCurrentOrganizationWorkspace(OrganizationType.SystemAdmin);

    return children;
}
