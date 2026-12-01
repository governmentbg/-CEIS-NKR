import { afterEach, describe, expect, it } from "vitest";

import { applicationLogOperationType } from "@/building-blocks/application-log";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { applicationLogWriteFailure } from "@/tests/integration/module-test-doubles";
import {
    createConcedent,
    invitePendingConcedentEmployee,
} from "@/tests/integration/shared-initial-data-factory";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";
import { acceptOrganizationInvitationAction } from "../../application/accept-organization-invitation/accept-organization-invitation.action";
import { organizationTestingRepository } from "./organization-testing-repository";

// The audit insert is the last statement of the acceptance transaction, so
// making it reject is the only way to observe whether Better Auth's membership
// write joined that transaction and is rolled back with it. Only writes made
// while the flag is on fail, leaving the fixtures built by this file's
// arrangement untouched.
afterEach(() => {
    applicationLogWriteFailure.isEnabled = false;
});

describe("acceptOrganizationInvitationAction", () => {
    describe("failure", () => {
        it("rolls back the membership when the application log write fails", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("AcceptRollback Municipality"),
                concedentName: uniqueName("AcceptRollback Concedent"),
            });
            const pending = await invitePendingConcedentEmployee({
                organizationId: concedent.organizationId,
                inviterUserId: concedent.employeeUserId,
                email: uniqueEmail("accept-rollback-officer"),
                roles: [authorizationRoleNames.organizationOfficer],
            });
            applicationLogWriteFailure.isEnabled = true;

            // Act / Assert
            await expect(
                acceptOrganizationInvitationAction(pending.invitationId),
            ).rejects.toThrow(applicationLogWriteFailure.message);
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
            expect(invitation?.status).toBe("pending");
            expect(
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.acceptOrganizationInvitation,
                        contextKey: "invitationId",
                        contextValue: pending.invitationId,
                    },
                ),
            ).toBeNull();
        });
    });
});
