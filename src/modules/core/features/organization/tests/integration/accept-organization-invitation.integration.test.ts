import { describe, expect, it } from "vitest";

import { employeeStatus } from "@/building-blocks/domain/employee-status";
import { invitationStatus } from "@/building-blocks/domain/invitation-status";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    acceptInvitationAsUser,
    blockOrganization,
    createConcedent,
    createPendingConcedentInvitation,
    createSignedInUser,
    invitePendingConcedentEmployee,
} from "@/tests/integration/shared-initial-data-factory";
import { signInAsUser, signOut } from "@/tests/integration/test-auth";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import { acceptOrganizationInvitationAction } from "../../application/accept-organization-invitation/accept-organization-invitation.action";
import { organizationTestingRepository } from "./organization-testing-repository";

const missingInvitationId = "00000000-0000-7000-8000-000000000000";

describe("acceptOrganizationInvitationAction", () => {
    describe("success", () => {
        it("creates an active membership with the invited role for the recipient", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Harborview Municipality",
                concedentName: "Harborview Roads Concedent",
            });
            const role = authorizationRoleNames.organizationOfficer;
            const pending = await invitePendingConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "harborview-officer@example.test",
                roles: [role],
            });

            // Act
            const result = await acceptOrganizationInvitationAction(
                pending.invitationId,
            );

            // Assert
            expectSuccessResult(result);

            const employee =
                await organizationTestingRepository.findEmployeeByUserAndOrganization(
                    pending.inviteeUserId,
                    concedent.organizationId,
                );
            expect(employee?.role).toBe(role);
            expect(employee?.status).toBe(employeeStatus.active);
        });

        it("creates the membership for a signed-in user whose email differs from the invited address", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Riverbend Municipality"),
                concedentName: uniqueName("Riverbend Roads Concedent"),
            });
            const role = authorizationRoleNames.organizationOfficer;
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: uniqueEmail("riverbend-invited"),
                roles: [role],
            });
            const { userId } = await createSignedInUser({
                email: uniqueEmail("riverbend-eauth-account"),
            });

            // Act
            const result =
                await acceptOrganizationInvitationAction(invitationId);

            // Assert
            expectSuccessResult(result);
            expect(result.value.workspacePath).toBe(
                `/concedent/${concedent.organizationId}`,
            );
            const employee =
                await organizationTestingRepository.findEmployeeByUserAndOrganization(
                    userId,
                    concedent.organizationId,
                );
            expect(employee?.role).toBe(role);
            expect(employee?.status).toBe(employeeStatus.active);
            const invitation =
                await organizationTestingRepository.findInvitationById(
                    invitationId,
                );
            expect(invitation?.status).toBe(invitationStatus.accepted);
        });
    });

    describe("failure", () => {
        it("rejects an invitation that has already been accepted", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Oakridge Municipality"),
                concedentName: uniqueName("Oakridge Roads Concedent"),
            });
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: uniqueEmail("oakridge-invited"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            const firstUser = await createSignedInUser({
                email: uniqueEmail("oakridge-first"),
            });
            await acceptInvitationAsUser({
                invitationId,
                userId: firstUser.userId,
            });
            const secondUser = await createSignedInUser({
                email: uniqueEmail("oakridge-second"),
            });

            // Act
            const result =
                await acceptOrganizationInvitationAction(invitationId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const membership =
                await organizationTestingRepository.findEmployeeByUserAndOrganization(
                    secondUser.userId,
                    concedent.organizationId,
                );
            expect(membership).toBeNull();
        });

        it("rejects an expired invitation and leaves it pending", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Pinecrest Municipality"),
                concedentName: uniqueName("Pinecrest Roads Concedent"),
            });
            const pending = await invitePendingConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: uniqueEmail("pinecrest-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await prisma.invitation.update({
                data: { expiresAt: new Date(Date.now() - 1_000) },
                where: { id: pending.invitationId },
            });

            // Act
            const result = await acceptOrganizationInvitationAction(
                pending.invitationId,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const membership =
                await organizationTestingRepository.findEmployeeByUserAndOrganization(
                    pending.inviteeUserId,
                    concedent.organizationId,
                );
            expect(membership).toBeNull();
            const invitation =
                await organizationTestingRepository.findInvitationById(
                    pending.invitationId,
                );
            expect(invitation?.status).toBe(invitationStatus.pending);
        });

        it("rejects an unauthenticated caller", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(
                acceptOrganizationInvitationAction(missingInvitationId),
            ).rejects.toThrow();
        });

        it("rejects a caller that is already a member of the inviting organization", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Lakeshore Municipality",
                concedentName: "Lakeshore Roads Concedent",
            });
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "lakeshore-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await signInAsUser(concedent.employeeUserId);

            // Act
            const result =
                await acceptOrganizationInvitationAction(invitationId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects a caller that is already a member of a different organization", async () => {
            // Arrange
            const invitingConcedent = await createConcedent({
                organizationName: "Brookline Municipality",
                concedentName: "Brookline Roads Concedent",
            });
            const { invitationId } = await createPendingConcedentInvitation({
                organizationId: invitingConcedent.organizationId,
                inviterUserId: invitingConcedent.employeeUserId,
                email: "brookline-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });
            const otherConcedent = await createConcedent({
                organizationName: "Westport Municipality",
                concedentName: "Westport Roads Concedent",
            });
            await signInAsUser(otherConcedent.employeeUserId);

            // Act
            const result =
                await acceptOrganizationInvitationAction(invitationId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const membership =
                await organizationTestingRepository.findEmployeeByUserAndOrganization(
                    otherConcedent.employeeUserId,
                    invitingConcedent.organizationId,
                );
            expect(membership).toBeNull();
        });

        it("rejects accepting an invitation into a blocked organization", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Frostgate Municipality",
                concedentName: "Frostgate Roads Concedent",
            });
            const pending = await invitePendingConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "frostgate-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });
            await blockOrganization(concedent.organizationId);

            // Act / Assert
            await expect(
                acceptOrganizationInvitationAction(pending.invitationId),
            ).rejects.toThrow();
            const membership =
                await organizationTestingRepository.findEmployeeByUserAndOrganization(
                    pending.inviteeUserId,
                    concedent.organizationId,
                );
            expect(membership).toBeNull();
        });

        it("rejects an invitation that does not exist", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Meadowbrook Municipality"),
                concedentName: uniqueName("Meadowbrook Roads Concedent"),
            });
            await invitePendingConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: "meadowbrook-officer@example.test",
                roles: [authorizationRoleNames.organizationOfficer],
            });

            // Act
            const result =
                await acceptOrganizationInvitationAction(missingInvitationId);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
