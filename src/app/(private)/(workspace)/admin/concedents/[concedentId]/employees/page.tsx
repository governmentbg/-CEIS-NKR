import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { AdminConcedentEmployees } from "@/modules/core";

const manageConcedentsPermission = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.organizationProfile.employeesTitle);
}

export default async function AdminConcedentEmployeesPage({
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
        <AdminConcedentEmployees
            concedentId={concedentId}
            searchParams={toSingleValueSearchParams(resolvedSearchParams)}
        />
    );
}
