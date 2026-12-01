import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { ApplicationLogTable } from "@/modules/core";

const viewApplicationLogPermission = {
    registry: [authorizationPermissions.registry.viewAudit],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.applicationLog.title);
}

export default async function AdminApplicationLogPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: viewApplicationLogPermission,
    });

    const resolvedSearchParams = await searchParams;

    return (
        <PrivatePageLayout titleKeyword={str.core.applicationLog.title}>
            <ApplicationLogTable
                searchParams={toSingleValueSearchParams(resolvedSearchParams)}
                exportHref="/api/admin/application-log/export"
            />
        </PrivatePageLayout>
    );
}
