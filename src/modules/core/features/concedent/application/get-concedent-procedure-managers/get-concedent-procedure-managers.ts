import "server-only";

import { organizationStatus } from "@/building-blocks/domain/organization-status";
import {
    authorizationPermissions,
    authorizationRoles,
    splitRoleValue,
} from "@/building-blocks/infrastructure/authorization";
import { concedentReadOnlyRepository } from "../../infrastructure/concedent-read-only-repository";

export type ConcedentProcedureManagersDto = {
    readonly organizationId: string;
    readonly organizationName: string;
    readonly emails: readonly string[];
};

const procedureManagerRoleNames = new Set(
    Object.entries(authorizationRoles)
        .filter(
            ([, role]) =>
                role.authorize({
                    procedures: [authorizationPermissions.procedures.manage],
                }).success,
        )
        .map(([roleName]) => roleName),
);

export async function getConcedentProcedureManagers(
    organizationIds: readonly string[],
): Promise<readonly ConcedentProcedureManagersDto[]> {
    const rows =
        await concedentReadOnlyRepository.findActiveEmployeesByOrganizationIds(
            organizationIds,
        );

    return rows.map((row) => ({
        organizationId: row.organizationId,
        organizationName: row.organizationName,
        emails:
            row.organizationStatus === organizationStatus.active
                ? row.employees
                      .filter((employee) => canManageProcedures(employee.role))
                      .map((employee) => employee.email)
                : [],
    }));
}

function canManageProcedures(role: string): boolean {
    return splitRoleValue(role).some((roleName) =>
        procedureManagerRoleNames.has(roleName),
    );
}
