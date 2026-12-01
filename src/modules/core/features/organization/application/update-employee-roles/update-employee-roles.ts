import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { organizationRepository } from "../../infrastructure/organization-repository";

export async function updateEmployeeRolesUseCase(
    employeeId: string,
    roles: string[],
): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.organization,
        operationType: applicationLogOperationType.updateEmployeeRoles,
    });

    await executeInTransaction(async () => {
        await organizationRepository.updateEmployeeRoles(
            employeeId,
            roles.join(","),
        );

        await writeLog({ employeeId, roles });
    });

    return success();
}
