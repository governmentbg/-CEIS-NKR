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

export default async function AdminEmployeesPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: updateEmployeePermission,
    });

    const [{ id }, resolvedSearchParams] = await Promise.all([
        authorizationService.getRequiredCurrentActiveOrganization(),
        searchParams,
    ]);

    return (
        <OrganizationEmployees
            organizationId={id}
            searchParams={toSingleValueSearchParams(resolvedSearchParams)}
        />
    );
}
