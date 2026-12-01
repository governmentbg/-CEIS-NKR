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
    createPendingConcedentInvitation,
} from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import { cancelOrganizationInvitationAction } from "../../application/cancel-organization-invitation/cancel-organization-invitation.action";
import { organizationTestingRepository } from "./organization-testing-repository";

const missingInvitationId = "00000000-0000-7000-8000-000000000000";

describe("cancelOrganizationInvitationAction", () => {
    describe("success", () => {
        it("cancels a pending invitation of the active organization", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Sunnyvale Municipality",
                concedentName: "Sunnyvale Roads Concedent",
            });
            const email = "sunnyvale-officer@example.test";
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email,
                roles: [authorizationRoleNames.organizationOfficer],
            });

            // Act
            const result =
                await cancelOrganizationInvitationAction(invitationId);

            // Assert
            expectSuccessResult(result);
            expect(
                await organizationTestingRepository.findPendingInvitationByEmail(
                    concedent.organizationId,
                    email,
                ),
            ).toBeNull();
        });

        it("lets a system administrator cancel an invitation of a concedent organization it is not a member of", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Ashgrove Municipality"),
                concedentName: uniqueName("Ashgrove Roads Concedent"),
            });
            const email = uniqueEmail("ashgrove-officer");
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email,
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsSeededSystemAdministrator();

            // Act
            const result =
                await cancelOrganizationInvitationAction(invitationId);

            // Assert
            expectSuccessResult(result);
            expect(
                await organizationTestingRepository.findPendingInvitationByEmail(
                    concedent.organizationId,
                    email,
                ),
            ).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects cancelling an invitation that is already cancelled", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Ravenhill Municipality"),
                concedentName: uniqueName("Ravenhill Roads Concedent"),
            });
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: uniqueEmail("ravenhill-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            expectSuccessResult(
                await cancelOrganizationInvitationAction(invitationId),
            );

            // Act
            const result =
                await cancelOrganizationInvitationAction(invitationId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects an empty invitation id with a validation error", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Roseville Municipality",
                concedentName: "Roseville Roads Concedent",
                signInAsConcedent: true,
            });
            expect(concedent.organizationId).toBeTruthy();

            // Act
            const result = await cancelOrganizationInvitationAction("");

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
        });

        it("rejects an invitation that does not exist", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Brighton Municipality",
                concedentName: "Brighton Roads Concedent",
                signInAsConcedent: true,
            });
            expect(concedent.organizationId).toBeTruthy();

            // Act
            const result =
                await cancelOrganizationInvitationAction(missingInvitationId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a member without the invitation-cancel permission and keeps the invitation pending", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Fairview Municipality",
                concedentName: "Fairview Roads Concedent",
            });
            const email = "fairview-invitee@example.test";
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email,
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await addConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "fairview-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsEmployee: true,
            });

            // Act / Assert
            await expect(
                cancelOrganizationInvitationAction(invitationId),
            ).rejects.toThrow();
            const stillPending =
                await organizationTestingRepository.findPendingInvitationByEmail(
                    concedent.organizationId,
                    email,
                );
            expect(stillPending?.id).toBe(invitationId);
        });
    });
});
