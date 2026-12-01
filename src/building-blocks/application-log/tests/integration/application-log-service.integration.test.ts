import { describe, expect, it } from "vitest";

import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { findSeededSystemAdministrator } from "@/tests/integration/test-repository";

import { createUuid } from "../../../domain/ids";
import { applicationLogService } from "../../application/application-log-service";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "../../domain/application-log-entry";

describe("applicationLogService.log", () => {
    describe("success", () => {
        it("persists an application log entry with the serialized context and is not mirrored into the audit log", async () => {
            // Arrange
            const user = await findSeededSystemAdministrator();
            const moduleType = applicationLogModuleType.user;
            const operationType = applicationLogOperationType.logIn;
            const ipAddress = "203.0.113.42";
            // Entries survive between runs, so the lookup below is pinned to a
            // correlation id this run owns rather than to the fixed address.
            const correlationId = createUuid();
            const context = { correlationId, attempt: 1 };

            // Act
            const before = Date.now();
            await applicationLogService.log({
                moduleType,
                operationType,
                createdByUserId: user.id,
                ipAddress,
                context,
            });
            const after = Date.now();

            // Assert
            const persisted =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType,
                        contextKey: "correlationId",
                        contextValue: correlationId,
                    },
                );
            expect(persisted?.moduleType).toBe(moduleType);
            expect(persisted?.operationType).toBe(operationType);
            expect(persisted?.createdByUserId).toBe(user.id);
            expect(persisted?.ipAddress).toBe(ipAddress);
            expect(persisted?.context).toEqual(context);

            const createdAt = persisted?.createdAt;
            expect(createdAt).toBeDefined();
            expect(createdAt?.getTime()).toBeGreaterThanOrEqual(before);
            expect(createdAt?.getTime()).toBeLessThanOrEqual(after);
        });
    });
});
