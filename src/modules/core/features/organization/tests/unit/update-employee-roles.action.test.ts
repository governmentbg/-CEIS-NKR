import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../organization-authorization-service", () => ({
    organizationAuthorizationService: {
        requireManageEmployees: vi.fn(),
    },
}));
vi.mock("../../infrastructure/organization-repository", () => ({
    organizationRepository: {
        findEmployeeById: vi.fn(),
        findById: vi.fn(),
    },
}));
vi.mock(
    "../../application/update-employee-roles/update-employee-roles",
    () => ({ updateEmployeeRolesUseCase: vi.fn() }),
);
vi.mock("../../application/revalidate-employee-management-paths", () => ({
    revalidateEmployeeManagementPaths: vi.fn(),
}));

import { OrganizationType } from "@/building-blocks/domain/organization-type";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { roleNamesByOrganizationType } from "@/building-blocks/infrastructure/authorization";
import { expectFailureResult } from "@/tests/default-assertions";
import { revalidateEmployeeManagementPaths } from "../../application/revalidate-employee-management-paths";
import { updateEmployeeRolesUseCase } from "../../application/update-employee-roles/update-employee-roles";
import { updateEmployeeRolesAction } from "../../application/update-employee-roles/update-employee-roles.action";
import { organizationRepository } from "../../infrastructure/organization-repository";
import { organizationAuthorizationService } from "../../organization-authorization-service";

const findEmployeeMock = vi.mocked(organizationRepository.findEmployeeById);
const findOrganizationMock = vi.mocked(organizationRepository.findById);
const useCaseMock = vi.mocked(updateEmployeeRolesUseCase);
const revalidateMock = vi.mocked(revalidateEmployeeManagementPaths);

const employeeId = "11111111-1111-7111-8111-111111111111";
const organizationId = "22222222-2222-7222-8222-222222222222";
const validRoles = Object.values(
    roleNamesByOrganizationType[OrganizationType.Concedent],
);

beforeEach(() => {
    vi.clearAllMocks();
    findEmployeeMock.mockResolvedValue({
        id: employeeId,
        organizationId,
    } as never);
    findOrganizationMock.mockResolvedValue({
        id: organizationId,
        organizationType: OrganizationType.Concedent,
    } as never);
});

describe("updateEmployeeRolesAction", () => {
    describe("failure", () => {
        it("rejects a malformed employee id before loading the employee", async () => {
            // Arrange
            const invalidEmployeeId = "not-a-uuid";

            // Act
            const result = await updateEmployeeRolesAction(
                invalidEmployeeId,
                validRoles,
            );

            // Assert
            expectFailureResult(result);
            expect(findEmployeeMock).not.toHaveBeenCalled();
        });

        it("reports a failure when the employee's organization cannot be found", async () => {
            // Arrange
            findOrganizationMock.mockResolvedValue(null);

            // Act
            const result = await updateEmployeeRolesAction(
                employeeId,
                validRoles,
            );

            // Assert
            expectFailureResult(result);
            expect(useCaseMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the employee pages", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: "employee.rejected",
            });
            useCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await updateEmployeeRolesAction(
                employeeId,
                validRoles,
            );

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(
                organizationAuthorizationService.requireManageEmployees,
            ).toHaveBeenCalledWith(organizationId);
            expect(revalidateMock).not.toHaveBeenCalled();
        });
    });
});
