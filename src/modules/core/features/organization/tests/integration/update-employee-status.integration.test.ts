import { describe, expect, it } from "vitest";

import { employeeStatus } from "@/building-blocks/domain/employee-status";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    addConcedentEmployee,
    createConcedent,
} from "@/tests/integration/shared-initial-data-factory";
import {
    signInAsSeededSystemAdministrator,
    signInAsUser,
} from "@/tests/integration/test-auth";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import { updateEmployeeStatusAction } from "../../application/update-employee-status/update-employee-status.action";
import { organizationTestingRepository } from "./organization-testing-repository";

const missingEmployeeId = "00000000-0000-7000-8000-000000000000";

describe("updateEmployeeStatusAction", () => {
    describe("success", () => {
        it("blocks another employee of the administrator's organization", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Goldcrest Municipality",
                concedentName: "Goldcrest Roads Concedent",
            });
            const target = await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "goldcrest-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsUser(concedent.employeeUserId);
            const newStatus = employeeStatus.blocked;

            // Act
            const result = await updateEmployeeStatusAction(
                target.employeeId,
                newStatus,
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await organizationTestingRepository.findEmployeeById(
                    target.employeeId,
                );
            expect(persisted?.status).toBe(newStatus);
        });

        it("lets a system administrator block an employee of a concedent organization it is not a member of", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Windmere Municipality"),
                concedentName: uniqueName("Windmere Roads Concedent"),
            });
            const target = await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: uniqueEmail("windmere-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsSeededSystemAdministrator();
            const newStatus = employeeStatus.blocked;

            // Act
            const result = await updateEmployeeStatusAction(
                target.employeeId,
                newStatus,
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await organizationTestingRepository.findEmployeeById(
                    target.employeeId,
                );
            expect(persisted?.status).toBe(newStatus);
        });
    });

    describe("failure", () => {
        it("forbids an administrator of a different organization and leaves the status unchanged", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Stonegate Municipality",
                concedentName: "Stonegate Roads Concedent",
            });
            const target = await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "stonegate-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await createConcedent({
                organizationName: "Ironwood Municipality",
                concedentName: "Ironwood Roads Concedent",
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                updateEmployeeStatusAction(
                    target.employeeId,
                    employeeStatus.blocked,
                ),
            ).rejects.toThrow();
            const persisted =
                await organizationTestingRepository.findEmployeeById(
                    target.employeeId,
                );
            expect(persisted?.status).toBe(employeeStatus.active);
        });

        it("rejects an administrator changing its own status", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Silvercreek Municipality",
                concedentName: "Silvercreek Roads Concedent",
            });
            await signInAsUser(concedent.employeeUserId);

            // Act
            const result = await updateEmployeeStatusAction(
                concedent.employeeId,
                employeeStatus.blocked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted =
                await organizationTestingRepository.findEmployeeById(
                    concedent.employeeId,
                );
            expect(persisted?.status).toBe(employeeStatus.active);
        });

        it("rejects an employee that does not exist", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Maple Ridge Municipality",
                concedentName: "Maple Ridge Roads Concedent",
            });
            await signInAsUser(concedent.employeeUserId);

            // Act
            const result = await updateEmployeeStatusAction(
                missingEmployeeId,
                employeeStatus.blocked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
