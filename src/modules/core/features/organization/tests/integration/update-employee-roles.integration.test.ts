import { describe, expect, it } from "vitest";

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

import { updateEmployeeRolesAction } from "../../application/update-employee-roles/update-employee-roles.action";
import { organizationTestingRepository } from "./organization-testing-repository";

const missingEmployeeId = "00000000-0000-7000-8000-000000000000";

describe("updateEmployeeRolesAction", () => {
    describe("success", () => {
        it("replaces the roles of another employee in the administrator's organization", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Brightwater Municipality",
                concedentName: "Brightwater Roads Concedent",
            });
            const target = await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "brightwater-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsUser(concedent.employeeUserId);
            const newRole = authorizationRoleNames.organizationAdministrator;

            // Act
            const result = await updateEmployeeRolesAction(target.employeeId, [
                newRole,
            ]);

            // Assert
            expectSuccessResult(result);
            const persisted =
                await organizationTestingRepository.findEmployeeById(
                    target.employeeId,
                );
            expect(persisted?.role).toBe(newRole);
        });

        it("lets a system administrator replace the roles of a concedent employee with concedent roles", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Willowbank Municipality"),
                concedentName: uniqueName("Willowbank Roads Concedent"),
            });
            const target = await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: uniqueEmail("willowbank-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsSeededSystemAdministrator();
            const newRole = authorizationRoleNames.organizationAdministrator;

            // Act
            const result = await updateEmployeeRolesAction(target.employeeId, [
                newRole,
            ]);

            // Assert
            expectSuccessResult(result);
            const persisted =
                await organizationTestingRepository.findEmployeeById(
                    target.employeeId,
                );
            expect(persisted?.role).toBe(newRole);
        });
    });

    describe("failure", () => {
        it("forbids an administrator of a different organization and leaves the roles unchanged", async () => {
            // Arrange
            const officerRole = authorizationRoleNames.organizationOfficer;
            const concedent = await createConcedent({
                organizationName: "Clovervale Municipality",
                concedentName: "Clovervale Roads Concedent",
            });
            const target = await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "clovervale-officer@example.test",
                roles: [officerRole],
            });
            await createConcedent({
                organizationName: "Thornbury Municipality",
                concedentName: "Thornbury Roads Concedent",
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                updateEmployeeRolesAction(target.employeeId, [
                    authorizationRoleNames.organizationAdministrator,
                ]),
            ).rejects.toThrow();
            const persisted =
                await organizationTestingRepository.findEmployeeById(
                    target.employeeId,
                );
            expect(persisted?.role).toBe(officerRole);
        });

        it("rejects a role that is invalid for the organization type", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Elmhurst Municipality",
                concedentName: "Elmhurst Roads Concedent",
            });
            const target = await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "elmhurst-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsUser(concedent.employeeUserId);

            // Act
            const result = await updateEmployeeRolesAction(target.employeeId, [
                authorizationRoleNames.systemGlobalAdministrator,
            ]);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["roles"]],
            });
        });

        it("rejects an employee that does not exist", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Sycamore Municipality",
                concedentName: "Sycamore Roads Concedent",
            });
            await signInAsUser(concedent.employeeUserId);

            // Act
            const result = await updateEmployeeRolesAction(missingEmployeeId, [
                authorizationRoleNames.organizationOfficer,
            ]);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
