import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import {
    uniqueEmail,
    uniqueName,
} from "@/tests/integration/unique-fixture-data";

import { createConcedentAction } from "../../application/create-concedent/create-concedent.action";

describe("createConcedentAction", () => {
    describe("success", () => {
        it("records a Concedent/CreateConcedent entry for the acting administrator", async () => {
            // Arrange
            const organizationName = uniqueName("AppLogCreate Municipality");
            const concedentName = uniqueName("AppLogCreate Concedent");
            const invitationEmail = uniqueEmail("app-log-create-concedent");
            const { userId: administratorUserId } =
                await signInAsSeededSystemAdministrator();

            // Act
            const result = await createConcedentAction({
                concedentName,
                concedentType: ConcedentType.Municipal,
                invitationEmail,
                organizationName,
            });

            // Assert
            expectSuccessResult(result);
            const { concedentId, organizationId } = result.value;
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.createConcedent,
                        contextKey: "concedentId",
                        contextValue: concedentId,
                    },
                );
            expect(persisted?.moduleType).toBe(
                applicationLogModuleType.concedent,
            );
            expect(persisted?.operationType).toBe(
                applicationLogOperationType.createConcedent,
            );
            expect(persisted?.createdByUserId).toBe(administratorUserId);
            expect(persisted?.context).toEqual({ concedentId, organizationId });
        });
    });
});
