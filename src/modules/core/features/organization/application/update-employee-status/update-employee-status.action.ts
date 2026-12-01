"use server";

import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { organizationRepository } from "../../infrastructure/organization-repository";
import { organizationAuthorizationService } from "../../organization-authorization-service";
import { revalidateEmployeeManagementPaths } from "../revalidate-employee-management-paths";
import { updateEmployeeStatusUseCase } from "./update-employee-status";
import {
    invalidUpdateEmployeeStatusKeyword,
    updateEmployeeStatusSchema,
} from "./update-employee-status.validation";

export async function updateEmployeeStatusAction(
    employeeId: string,
    newStatus: string,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateEmployeeStatusSchema,
        input: { employeeId, newStatus },
        messageKeyword: invalidUpdateEmployeeStatusKeyword,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const employee = await organizationRepository.findEmployeeById(
        validationResult.value.employeeId,
    );

    if (!employee) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: invalidUpdateEmployeeStatusKeyword,
        });
    }

    await organizationAuthorizationService.requireManageEmployees(
        employee.organizationId,
    );

    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    const result = await updateEmployeeStatusUseCase({
        currentUserId: currentUser.id,
        employee,
        newStatus: validationResult.value.newStatus,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidateEmployeeManagementPaths(employee.organizationId);

    return success();
}
