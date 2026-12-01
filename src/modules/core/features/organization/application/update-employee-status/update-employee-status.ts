import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    type EmployeeStatus,
    employeeStatus,
} from "@/building-blocks/domain/employee-status";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { sessionRepository } from "../../../authentication/infrastructure/session-repository";
import { organizationRepository } from "../../infrastructure/organization-repository";

type UpdateEmployeeStatusInput = {
    readonly currentUserId: string;
    readonly employee: { id: string; organizationId: string; userId: string };
    readonly newStatus: EmployeeStatus;
};

export async function updateEmployeeStatusUseCase({
    currentUserId,
    employee,
    newStatus,
}: UpdateEmployeeStatusInput): Promise<Result> {
    if (employee.userId === currentUserId) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.employees.errors.cannotUpdateOwnStatus,
        });
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.organization,
        operationType: applicationLogOperationType.updateEmployeeStatus,
    });

    await executeInTransaction(async () => {
        await organizationRepository.updateEmployeeStatus(
            employee.id,
            newStatus,
        );
        if (newStatus === employeeStatus.blocked) {
            await sessionRepository.clearActiveOrganizationFromUserSessions(
                employee.userId,
                employee.organizationId,
            );
        }

        await writeLog({
            employeeId: employee.id,
            organizationId: employee.organizationId,
            status: newStatus,
        });
    });

    return success();
}
