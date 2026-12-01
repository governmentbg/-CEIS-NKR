import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/organization-repository", () => ({
    organizationRepository: {
        findEmployeeById: vi.fn(),
    },
}));
vi.mock("../../organization-authorization-service", () => ({
    organizationAuthorizationService: {
        requireManageEmployees: vi.fn(),
    },
}));
vi.mock(
    "../../application/update-employee-status/update-employee-status",
    () => ({
        updateEmployeeStatusUseCase: vi.fn(),
    }),
);
vi.mock("../../application/revalidate-employee-management-paths", () => ({
    revalidateEmployeeManagementPaths: vi.fn(),
}));

import { expectFailureResult } from "@/tests/default-assertions";
import { revalidateEmployeeManagementPaths } from "../../application/revalidate-employee-management-paths";
import { updateEmployeeStatusUseCase } from "../../application/update-employee-status/update-employee-status";
import { updateEmployeeStatusAction } from "../../application/update-employee-status/update-employee-status.action";
import { organizationRepository } from "../../infrastructure/organization-repository";

const findEmployeeMock = vi.mocked(organizationRepository.findEmployeeById);
const useCaseMock = vi.mocked(updateEmployeeStatusUseCase);
const revalidateMock = vi.mocked(revalidateEmployeeManagementPaths);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateEmployeeStatusAction", () => {
    describe("failure", () => {
        it("rejects a malformed employee id before loading the employee", async () => {
            // Arrange
            const invalidEmployeeId = "not-a-uuid";

            // Act
            const result = await updateEmployeeStatusAction(
                invalidEmployeeId,
                "active",
            );

            // Assert
            expectFailureResult(result);
            expect(findEmployeeMock).not.toHaveBeenCalled();
            expect(useCaseMock).not.toHaveBeenCalled();
            expect(revalidateMock).not.toHaveBeenCalled();
        });
    });
});
