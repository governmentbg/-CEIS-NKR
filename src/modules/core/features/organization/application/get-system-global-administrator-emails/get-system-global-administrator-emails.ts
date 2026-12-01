import "server-only";

import {
    authorizationRoleNames,
    splitRoleValue,
} from "@/building-blocks/infrastructure/authorization";
import { organizationReadOnlyRepository } from "../../infrastructure/organization-read-only-repository";

export async function getSystemGlobalAdministratorEmails(): Promise<
    readonly string[]
> {
    const employees =
        await organizationReadOnlyRepository.findActiveSystemAdminEmployees();

    return employees
        .filter((employee) =>
            splitRoleValue(employee.role).includes(
                authorizationRoleNames.systemGlobalAdministrator,
            ),
        )
        .map((employee) => employee.email);
}
