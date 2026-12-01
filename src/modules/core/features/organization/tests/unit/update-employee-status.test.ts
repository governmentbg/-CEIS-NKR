import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/application-log", () => ({
    applicationLogModuleType: { organization: "organization" },
    applicationLogOperationType: {
        updateEmployeeStatus: "updateEmployeeStatus",
    },
    prepareCurrentUserOperationLog: vi.fn(async () => vi.fn()),
}));
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("../../../authentication/infrastructure/session-repository", () => ({
    sessionRepository: {
        clearActiveOrganizationFromUserSessions: vi.fn(),
    },
}));
vi.mock("../../infrastructure/organization-repository", () => ({
    organizationRepository: {
        updateEmployeeStatus: vi.fn(),
    },
}));

import { employeeStatus } from "@/building-blocks/domain/employee-status";
import { sessionRepository } from "../../../authentication/infrastructure/session-repository";
import { updateEmployeeStatusUseCase } from "../../application/update-employee-status/update-employee-status";
import { organizationRepository } from "../../infrastructure/organization-repository";

const updateStatusMock = vi.mocked(organizationRepository.updateEmployeeStatus);
const clearSessionsMock = vi.mocked(
    sessionRepository.clearActiveOrganizationFromUserSessions,
);

const employeeId = "11111111-1111-7111-8111-111111111111";
const organizationId = "22222222-2222-7222-8222-222222222222";
const employeeUserId = "33333333-3333-7333-8333-333333333333";
const currentUserId = "44444444-4444-7444-8444-444444444444";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateEmployeeStatusUseCase", () => {
    describe("success", () => {
        it("updates the status without clearing the employee's sessions when the employee is not blocked", async () => {
            // Arrange
            const employee = {
                id: employeeId,
                userId: employeeUserId,
                organizationId,
            } as never;

            // Act
            await updateEmployeeStatusUseCase({
                currentUserId,
                employee,
                newStatus: employeeStatus.active,
            } as never);

            // Assert
            expect(updateStatusMock).toHaveBeenCalledWith(
                employeeId,
                employeeStatus.active,
            );
            expect(clearSessionsMock).not.toHaveBeenCalled();
        });
    });
});
