import { afterEach, describe, expect, it } from "vitest";

import { applicationLogOperationType } from "@/building-blocks/application-log";
import { organizationStatus } from "@/building-blocks/domain/organization-status";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { applicationLogWriteFailure } from "@/tests/integration/module-test-doubles";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { updateOrganizationStatusAction } from "../../application/update-organization-status/update-organization-status.action";
import { organizationTestingRepository } from "./organization-testing-repository";

// The audit insert is the last statement of the business transaction, so making
// it reject is the only way to observe whether the surrounding transaction is
// rolled back. Only writes made while the flag is on fail, leaving the fixtures
// built by this file's arrangement untouched.
afterEach(() => {
    applicationLogWriteFailure.isEnabled = false;
});

describe("updateOrganizationStatusAction", () => {
    describe("failure", () => {
        it("rolls back the status change when the application log write fails", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("AppLogRollback Municipality"),
                concedentName: uniqueName("AppLogRollback Concedent"),
            });
            await signInAsSeededSystemAdministrator();
            applicationLogWriteFailure.isEnabled = true;

            // Act / Assert
            await expect(
                updateOrganizationStatusAction(
                    organizationId,
                    organizationStatus.blocked,
                ),
            ).rejects.toThrow(applicationLogWriteFailure.message);
            const organization =
                await organizationTestingRepository.findById(organizationId);
            expect(organization?.status).toBe(organizationStatus.active);
            expect(
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.updateOrganizationStatus,
                        contextKey: "organizationId",
                        contextValue: organizationId,
                    },
                ),
            ).toBeNull();
        });
    });
});
