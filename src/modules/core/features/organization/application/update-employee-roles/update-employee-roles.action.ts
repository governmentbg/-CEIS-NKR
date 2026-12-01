"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { roleNamesByOrganizationType } from "@/building-blocks/infrastructure/authorization";
import { organizationRepository } from "../../infrastructure/organization-repository";
import { organizationAuthorizationService } from "../../organization-authorization-service";
import { revalidateEmployeeManagementPaths } from "../revalidate-employee-management-paths";
import { updateEmployeeRolesUseCase } from "./update-employee-roles";
import { updateEmployeeRolesSchema } from "./update-employee-roles.validation";

export async function updateEmployeeRolesAction(
    employeeId: string,
    roles: string[],
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateEmployeeRolesSchema,
        input: { employeeId, roles },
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
            messageKeyword: str.core.validation.invalid,
        });
    }

    await organizationAuthorizationService.requireManageEmployees(
        employee.organizationId,
    );

    const organization = await organizationRepository.findById(
        employee.organizationId,
    );

    if (!organization) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.core.validation.invalid,
        });
    }

    const validRoleValues = Object.values(
        roleNamesByOrganizationType[organization.organizationType],
    );
    const hasInvalidRole = validationResult.value.roles.some(
        (role) => !validRoleValues.includes(role),
    );

    if (hasInvalidRole) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.core.validation.invalid,
            issues: [
                {
                    path: ["roles"],
                    messageKeyword: str.core.validation.invalid,
                },
            ],
        });
    }

    const result = await updateEmployeeRolesUseCase(
        validationResult.value.employeeId,
        validationResult.value.roles,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidateEmployeeManagementPaths(employee.organizationId);

    return success();
}
