import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import {
    findSeededSystemAdminOrganization,
    seededSystemAdministrator,
} from "@/tests/integration/test-repository";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import { createOrganizationInvitationAction } from "../../application/create-organization-invitation/create-organization-invitation.action";
import type { CreateOrganizationInvitationFormInput } from "../../application/create-organization-invitation/create-organization-invitation.validation";
import { organizationTestingRepository } from "./organization-testing-repository";

function buildInvitationInput(
    email: string,
    organizationId: string,
    roles: readonly string[],
): CreateOrganizationInvitationFormInput {
    return { email, organizationId, roles: [...roles] };
}

describe("createOrganizationInvitationAction", () => {
    describe("success", () => {
        it("persists a pending invitation for the active organization with the chosen role", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Cedar Falls Municipality",
                concedentName: "Cedar Falls Roads Concedent",
                signInAsConcedent: true,
            });
            const email = "cedar-officer@example.test";
            const role = authorizationRoleNames.organizationOfficer;

            // Act
            const result = await createOrganizationInvitationAction(
                buildInvitationInput(email, concedent.organizationId, [role]),
            );

            // Assert
            expectSuccessResult(result);

            const persisted =
                await organizationTestingRepository.findPendingInvitationByEmail(
                    concedent.organizationId,
                    email,
                );
            expect(persisted?.email).toBe(email);
            expect(persisted?.role).toBe(role);
            expect(persisted?.organizationId).toBe(concedent.organizationId);
            expect(persisted?.status).toBe("pending");
        });

        it("lets a system administrator invite an employee into a concedent organization it is not a member of", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Larkspur Municipality"),
                concedentName: uniqueName("Larkspur Roads Concedent"),
            });
            const email = uniqueEmail("larkspur-officer");
            const role = authorizationRoleNames.organizationOfficer;
            await signInAsSeededSystemAdministrator();

            // Act
            const result = await createOrganizationInvitationAction(
                buildInvitationInput(email, concedent.organizationId, [role]),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await organizationTestingRepository.findPendingInvitationByEmail(
                    concedent.organizationId,
                    email,
                );
            expect(persisted?.role).toBe(role);
            expect(persisted?.organizationId).toBe(concedent.organizationId);
        });
    });

    describe("failure", () => {
        it("forbids a member without the invitation-create permission", async () => {
            // Arrange: an organization officer lacks invitation-create.
            const concedent = await createConcedent({
                organizationName: "Birchwood Municipality",
                concedentName: "Birchwood Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                createOrganizationInvitationAction(
                    buildInvitationInput(
                        "birchwood-new@example.test",
                        concedent.organizationId,
                        [authorizationRoleNames.organizationOfficer],
                    ),
                ),
            ).rejects.toThrow();
        });

        it("forbids an administrator inviting into another organization", async () => {
            // Arrange
            const target = await createConcedent({
                organizationName: uniqueName("Marigold Municipality"),
                concedentName: uniqueName("Marigold Roads Concedent"),
            });
            await createConcedent({
                organizationName: uniqueName("Foxglove Municipality"),
                concedentName: uniqueName("Foxglove Roads Concedent"),
                signInAsConcedent: true,
            });
            const email = uniqueEmail("marigold-officer");

            // Act / Assert
            await expect(
                createOrganizationInvitationAction(
                    buildInvitationInput(email, target.organizationId, [
                        authorizationRoleNames.organizationOfficer,
                    ]),
                ),
            ).rejects.toThrow();
            expect(
                await organizationTestingRepository.findPendingInvitationByEmail(
                    target.organizationId,
                    email,
                ),
            ).toBeNull();
        });

        it("forbids a concedent administrator inviting into the system organization", async () => {
            // Arrange: `concedents.manage_all` is scoped to concedents, so no
            // concedent-scoped permission opens up the system organization's
            // own membership.
            const systemOrganization =
                await findSeededSystemAdminOrganization();
            const concedent = await createConcedent({
                organizationName: uniqueName("Hawthorn Municipality"),
                concedentName: uniqueName("Hawthorn Roads Concedent"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });
            expect(concedent.organizationId).not.toBe(systemOrganization.id);
            const email = uniqueEmail("hawthorn-outsider");

            // Act / Assert
            await expect(
                createOrganizationInvitationAction(
                    buildInvitationInput(email, systemOrganization.id, [
                        authorizationRoleNames.systemGlobalAdministrator,
                    ]),
                ),
            ).rejects.toThrow();
            expect(
                await organizationTestingRepository.findPendingInvitationByEmail(
                    systemOrganization.id,
                    email,
                ),
            ).toBeNull();
        });

        it("rejects a role that is invalid for the organization type", async () => {
            // Arrange: a system-tier role is not assignable inside a
            // concedent organization.
            const concedent = await createConcedent({
                organizationName: "Stonebridge Municipality",
                concedentName: "Stonebridge Roads Concedent",
                signInAsConcedent: true,
            });

            // Act
            const result = await createOrganizationInvitationAction(
                buildInvitationInput(
                    "stonebridge-new@example.test",
                    concedent.organizationId,
                    [authorizationRoleNames.systemGlobalAdministrator],
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["roles"]],
            });
        });

        it("rejects an email that already belongs to an employee", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Clearwater Municipality",
                concedentName: "Clearwater Roads Concedent",
                signInAsConcedent: true,
            });
            const existingEmployeeEmail = seededSystemAdministrator.email;

            // Act
            const result = await createOrganizationInvitationAction(
                buildInvitationInput(
                    existingEmployeeEmail,
                    concedent.organizationId,
                    [authorizationRoleNames.organizationOfficer],
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.state,
                issuePaths: [["email"]],
            });
            expect(
                await organizationTestingRepository.findPendingInvitationByEmail(
                    concedent.organizationId,
                    existingEmployeeEmail,
                ),
            ).toBeNull();
        });

        it("rejects an email that already has a pending invitation", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: "Fox Hollow Municipality",
                concedentName: "Fox Hollow Roads Concedent",
                signInAsConcedent: true,
            });
            const email = "fox-hollow-officer@example.test";
            const role = authorizationRoleNames.organizationOfficer;
            const firstResult = await createOrganizationInvitationAction(
                buildInvitationInput(email, concedent.organizationId, [role]),
            );
            expectSuccessResult(firstResult);

            // Act
            const result = await createOrganizationInvitationAction(
                buildInvitationInput(email, concedent.organizationId, [role]),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.state,
                issuePaths: [["email"]],
            });
        });
    });
});
