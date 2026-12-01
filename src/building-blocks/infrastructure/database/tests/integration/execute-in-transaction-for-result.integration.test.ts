import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { findSeededSystemAdministrator } from "@/tests/integration/test-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "../../../../application-log";
import { createUuid } from "../../../../domain/ids";
import { failure, failureKind, success } from "../../../../domain/result";
import {
    executeInTransactionForResult,
    getDatabaseClient,
} from "../../unit-of-work";

async function writeMarkedEntry(
    createdByUserId: string,
    marker: string,
): Promise<void> {
    await getDatabaseClient().applicationLogEntry.create({
        data: {
            id: createUuid(),
            moduleType: applicationLogModuleType.user,
            operationType: applicationLogOperationType.logIn,
            createdByUserId,
            context: { marker },
            ipAddress: null,
        },
    });
}

function findMarkedEntry(marker: string) {
    return applicationLogTestingRepository.findByOperationAndContextValue({
        operationType: applicationLogOperationType.logIn,
        contextKey: "marker",
        contextValue: marker,
    });
}

describe("executeInTransactionForResult", () => {
    describe("success", () => {
        it("commits the writes made by the work and returns its value", async () => {
            // Arrange
            const marker = uniqueName("committed-marker");
            const actor = await findSeededSystemAdministrator();

            // Act
            const result = await executeInTransactionForResult(async () => {
                await writeMarkedEntry(actor.id, marker);

                return success({ marker });
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.marker).toBe(marker);
            expect(await findMarkedEntry(marker)).not.toBeNull();
        });
    });

    describe("failure", () => {
        it("rolls back the writes made before the failure and returns it", async () => {
            // Arrange
            const marker = uniqueName("rolled-back-marker");
            const actor = await findSeededSystemAdministrator();
            const error = {
                kind: failureKind.state,
                messageKeyword: "core.validation.invalid",
            };

            // Act
            const result = await executeInTransactionForResult(async () => {
                await writeMarkedEntry(actor.id, marker);

                return failure(error);
            });

            // Assert
            expectFailureResult(result, { kind: error.kind });
            expect(result.error.messageKeyword).toBe(error.messageKeyword);
            expect(await findMarkedEntry(marker)).toBeNull();
        });
    });
});
