import { describe, expect, it } from "vitest";

import {
    type OrganizationStatus,
    organizationStatus,
} from "@/building-blocks/domain/organization-status";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { findSeededSystemAdminOrganization } from "@/tests/integration/test-repository";

import { updateOrganizationStatusAction } from "../../application/update-organization-status/update-organization-status.action";
import { organizationTestingRepository } from "./organization-testing-repository";

describe("updateOrganizationStatusAction", () => {
    describe("success", () => {
        it("blocks a concedent organization as a system administrator", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: "Hollowmere Municipality",
                concedentName: "Hollowmere Roads Concedent",
            });
            await signInAsSeededSystemAdministrator();
            const newStatus = organizationStatus.blocked;

            // Act
            const result = await updateOrganizationStatusAction(
                organizationId,
                newStatus,
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await organizationTestingRepository.findById(organizationId);
            expect(persisted?.status).toBe(newStatus);
        });
    });

    describe("failure", () => {
        it("rejects updating the status of a non-concedent organization", async () => {
            // Arrange
            const organization = await findSeededSystemAdminOrganization();
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await updateOrganizationStatusAction(
                organization.id,
                organizationStatus.blocked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted = await organizationTestingRepository.findById(
                organization.id,
            );
            expect(persisted?.status).toBe(organizationStatus.active);
        });

        it("rejects an organization that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();
            const missingOrganizationId =
                "00000000-0000-7000-8000-000000000000";

            // Act
            const result = await updateOrganizationStatusAction(
                missingOrganizationId,
                organizationStatus.blocked,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("rejects a status outside the allowed set", async () => {
            // Arrange
            const organization = await findSeededSystemAdminOrganization();
            await signInAsSeededSystemAdministrator();
            const invalidStatus = "frozen" as OrganizationStatus;

            // Act
            const result = await updateOrganizationStatusAction(
                organization.id,
                invalidStatus,
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["status"]],
            });
            const persisted = await organizationTestingRepository.findById(
                organization.id,
            );
            expect(persisted?.status).toBe(organizationStatus.active);
        });

        it("forbids a concedent employee and leaves the status unchanged", async () => {
            // Arrange
            const target = await createConcedent({
                organizationName: "Elderglen Municipality",
                concedentName: "Elderglen Roads Concedent",
            });
            await createConcedent({
                organizationName: "Windermere Municipality",
                concedentName: "Windermere Roads Concedent",
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                updateOrganizationStatusAction(
                    target.organizationId,
                    organizationStatus.blocked,
                ),
            ).rejects.toThrow();
            const persisted = await organizationTestingRepository.findById(
                target.organizationId,
            );
            expect(persisted?.status).toBe(organizationStatus.active);
        });
    });
});
