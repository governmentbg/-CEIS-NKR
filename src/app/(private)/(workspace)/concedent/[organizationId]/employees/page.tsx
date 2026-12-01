import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { OrganizationEmployees } from "@/modules/core";

const updateEmployeePermission = {
    employee: [authorizationPermissions.employee.update],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.organizationProfile.employeesTitle);
}

export default async function ConcedentEmployeesPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ organizationId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const [{ organizationId }, resolvedSearchParams] = await Promise.all([
        params,
        searchParams,
    ]);

    await authorizationService.requirePermissions({
        organizationId,
        permissions: updateEmployeePermission,
    });

    return (
        <OrganizationEmployees
            organizationId={organizationId}
            searchParams={toSingleValueSearchParams(resolvedSearchParams)}
        />
    );
}
