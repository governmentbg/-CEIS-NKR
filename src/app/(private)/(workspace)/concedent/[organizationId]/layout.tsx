import { requireConcedentOrganizationWorkspace } from "@/modules/core";

export const dynamic = "force-dynamic";

export default async function ConcedentWorkspaceLayout({
    children,
    params,
}: Readonly<{
    children: React.ReactNode;
    params: Promise<unknown>;
}>) {
    const organizationId = await resolveConcedentWorkspaceParams(params);

    await requireConcedentOrganizationWorkspace(organizationId);

    return children;
}

async function resolveConcedentWorkspaceParams(
    params: Promise<unknown>,
): Promise<string> {
    const resolvedParams = await params;

    if (
        !resolvedParams ||
        typeof resolvedParams !== "object" ||
        !("organizationId" in resolvedParams) ||
        typeof resolvedParams.organizationId !== "string"
    ) {
        return "";
    }

    return resolvedParams.organizationId;
}
