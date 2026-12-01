import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { failureKind } from "../../../domain/result";
import {
    type ApplicationLogModuleType,
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
    createApplicationLogEntry,
} from "../../domain/application-log-entry";

const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validUserId = "11111111-1111-7111-8111-111111111111";

describe("createApplicationLogEntry", () => {
    describe("success", () => {
        it("generates an id, trims the user id, and defaults context and ipAddress to null for a login", () => {
            // Arrange
            const moduleType = applicationLogModuleType.user;
            const operationType = applicationLogOperationType.logIn;
            const createdByUserId = validUserId;
            const input = {
                moduleType,
                operationType,
                createdByUserId: `  ${createdByUserId}  `,
            };

            // Act
            const result = createApplicationLogEntry(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.id).toMatch(uuidPattern);
            expect(result.value.moduleType).toBe(moduleType);
            expect(result.value.operationType).toBe(operationType);
            expect(result.value.createdByUserId).toBe(createdByUserId);
            expect(result.value.context).toBeNull();
            expect(result.value.ipAddress).toBeNull();
        });

        it("preserves the context object and trims the ipAddress for a logout", () => {
            // Arrange
            const moduleType = applicationLogModuleType.user;
            const operationType = applicationLogOperationType.logOut;
            const ipAddress = "203.0.113.7";
            const context = { reason: "manual" };
            const input = {
                moduleType,
                operationType,
                createdByUserId: validUserId,
                ipAddress: `  ${ipAddress}  `,
                context,
            };

            // Act
            const result = createApplicationLogEntry(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.moduleType).toBe(moduleType);
            expect(result.value.operationType).toBe(operationType);
            expect(result.value.ipAddress).toBe(ipAddress);
            expect(result.value.context).toEqual(context);
        });

        it("returns no unmapped operation types when every operation type is offered to every module type", () => {
            // Arrange
            const moduleTypes = Object.values(applicationLogModuleType);
            const operationTypes = Object.values(applicationLogOperationType);

            // Act
            const unmappedOperationTypes = operationTypes.filter(
                (operationType) =>
                    !moduleTypes.some(
                        (moduleType) =>
                            createApplicationLogEntry({
                                moduleType,
                                operationType,
                                createdByUserId: validUserId,
                            }).isSuccess,
                    ),
            );

            // Assert
            expect(unmappedOperationTypes).toEqual([]);
        });

        it("returns no empty module types when every module type is offered every operation type", () => {
            // Arrange
            const moduleTypes = Object.values(applicationLogModuleType);
            const operationTypes = Object.values(applicationLogOperationType);

            // Act
            const moduleTypesWithoutOperations = moduleTypes.filter(
                (moduleType) =>
                    !operationTypes.some(
                        (operationType) =>
                            createApplicationLogEntry({
                                moduleType,
                                operationType,
                                createdByUserId: validUserId,
                            }).isSuccess,
                    ),
            );

            // Assert
            expect(moduleTypesWithoutOperations).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects a createdByUserId that is not a uuid", () => {
            // Arrange
            const input = {
                moduleType: applicationLogModuleType.user,
                operationType: applicationLogOperationType.logIn,
                createdByUserId: "not-a-uuid",
            };

            // Act
            const result = createApplicationLogEntry(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["createdByUserId"]],
            });
        });

        it("rejects an unknown moduleType", () => {
            // Arrange
            const input = {
                moduleType: "Unknown" as ApplicationLogModuleType,
                operationType: applicationLogOperationType.logIn,
                createdByUserId: validUserId,
            };

            // Act
            const result = createApplicationLogEntry(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["moduleType"]],
            });
        });

        it("rejects an unknown operationType", () => {
            // Arrange
            const input = {
                moduleType: applicationLogModuleType.user,
                operationType: "Delete" as ApplicationLogOperationType,
                createdByUserId: validUserId,
            };

            // Act
            const result = createApplicationLogEntry(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["operationType"]],
            });
        });
    });
});
