import {
    formatDate,
    formatPersonName,
} from "@/building-blocks/application/format";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import { buildListTableProps } from "@/building-blocks/domain/pagination";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    NkrTable,
    NkrTableCell,
    NkrTableEmpty,
    NkrTableRow,
    NkrTableSearch,
} from "@/components/common/nkr-table";
import { tw } from "@/components/lib/utils";
import type { EmployeeSortColumn } from "../../infrastructure/organization-read-only-repository";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";
import { organizationAuthorizationService } from "../../organization-authorization-service";
import { type AvailableRole, getRoleLabel } from "../available-roles";
import { EmployeeRowActions } from "./employee-row-actions";

// Columns that can be sorted from the UI. Matches the repository whitelist and
// each value doubles as the column `key` and the URL `sort` value.
const SORTABLE_COLUMNS = [
    "name",
    "email",
    "createdAt",
] as const satisfies readonly EmployeeSortColumn[];

export async function OrganizationEmployeesTable({
    availableRoles,
    organizationId,
    searchParams,
}: {
    readonly availableRoles: readonly AvailableRole[];
    readonly organizationId: string;
    readonly searchParams: Readonly<Record<string, string | undefined>>;
}) {
    const query = parseListQueryParams({
        searchParams,
        sortableColumns: SORTABLE_COLUMNS,
    });

    const [t, result, canUpdateEmployeeStatus, currentUser] = await Promise.all(
        [
            getTranslator(),
            organizationReadOnlyRepository.findEmployeesByOrganizationId(
                organizationId,
                query,
            ),
            organizationAuthorizationService.canManageEmployees(organizationId),
            authorizationService.getRequiredCurrentUserContext(),
        ],
    );

    const employees = result.items;
    const listProps = buildListTableProps(query, result);

    return (
        <section className="grid gap-4">
            <NkrTableSearch defaultValue={query.search} />
            <NkrTable
                headers={[
                    {
                        key: "name",
                        keyword: str.core.organizationProfile.table.name,
                        width: 20,
                        sortable: true,
                    },
                    {
                        key: "email",
                        keyword: str.core.organizationProfile.table.email,
                        width: 30,
                        sortable: true,
                    },
                    {
                        key: "role",
                        keyword: str.core.organizationProfile.table.role,
                        width: 30,
                    },
                    {
                        key: "createdAt",
                        keyword: str.core.organizationProfile.table.createdAt,
                        width: 20,
                        sortable: true,
                    },
                    {
                        key: "actions",
                        widthClassName: tw`w-12`,
                        align: "right",
                    },
                ]}
                {...listProps}
            >
                {employees.length ? (
                    employees.map((employee) => (
                        <NkrTableRow key={employee.id}>
                            <NkrTableCell className="font-medium">
                                {formatPersonName(
                                    employee.firstName,
                                    employee.lastName,
                                ) || "-"}
                            </NkrTableCell>
                            <NkrTableCell className="">
                                {employee.email}
                            </NkrTableCell>
                            <NkrTableCell className="">
                                {getRoleLabel(employee.role, availableRoles, t)}
                            </NkrTableCell>
                            <NkrTableCell className="">
                                {formatDate(employee.createdAt)}
                            </NkrTableCell>
                            <NkrTableCell className="text-right">
                                <EmployeeRowActions
                                    availableRoles={availableRoles}
                                    canUpdateRoles={canUpdateEmployeeStatus}
                                    currentRoles={employee.role}
                                    canUpdateStatus={
                                        canUpdateEmployeeStatus &&
                                        currentUser.id !== employee.userId
                                    }
                                    currentStatus={employee.status}
                                    employeeId={employee.id}
                                />
                            </NkrTableCell>
                        </NkrTableRow>
                    ))
                ) : (
                    <NkrTableEmpty
                        colSpan={5}
                        keyword={str.core.organizationProfile.employeesEmpty}
                    />
                )}
            </NkrTable>
        </section>
    );
}
