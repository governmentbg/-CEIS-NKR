import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { setBanStatusAction } from "../../application/set-ban-status/set-ban-status.action";

describe("setBanStatusAction", () => {
    describe("success", () => {
        it("records a User/UpdateUserStatus entry for the acting administrator", async () => {
            // Arrange
            const { employeeUserId } = await createConcedent({
                organizationName: uniqueName("AppLogBan Municipality"),
                concedentName: uniqueName("AppLogBan Concedent"),
            });
            const isBanned = true;
            const { userId: administratorUserId } =
                await signInAsSeededSystemAdministrator();

            // Act
            const result = await setBanStatusAction(employeeUserId, isBanned);

            // Assert
            expectSuccessResult(result);
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.updateUserStatus,
                        contextKey: "userId",
                        contextValue: employeeUserId,
                    },
                );
            expect(persisted?.moduleType).toBe(applicationLogModuleType.user);
            expect(persisted?.operationType).toBe(
                applicationLogOperationType.updateUserStatus,
            );
            expect(persisted?.createdByUserId).toBe(administratorUserId);
            expect(persisted?.context).toEqual({
                userId: employeeUserId,
                isBanned,
            });
        });
    });
});
