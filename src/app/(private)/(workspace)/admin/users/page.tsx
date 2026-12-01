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
import { UsersTable } from "@/modules/core";

const listUsersPermission = {
    user: [authorizationPermissions.user.list],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.systemUsers.title);
}

export default async function AdminUsersPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: listUsersPermission,
    });

    const resolvedSearchParams = await searchParams;

    return (
        <PrivatePageLayout titleKeyword={str.core.systemUsers.title}>
            <UsersTable
                searchParams={toSingleValueSearchParams(resolvedSearchParams)}
            />
        </PrivatePageLayout>
    );
}
