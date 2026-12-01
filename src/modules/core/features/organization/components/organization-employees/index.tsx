import { str } from "@/building-blocks/application/localization";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { getAvailableRoles } from "../available-roles";
import { OrganizationEmployeesTable } from "./organization-employees-table";

export async function OrganizationEmployees({
    organizationId,
    searchParams,
}: {
    readonly organizationId: string;
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const availableRoles = await getAvailableRoles(organizationId);

    return (
        <PrivatePageLayout
            titleKeyword={str.core.organizationProfile.employeesTitle}
        >
            <OrganizationEmployeesTable
                availableRoles={availableRoles}
                organizationId={organizationId}
                searchParams={searchParams}
            />
        </PrivatePageLayout>
    );
}
