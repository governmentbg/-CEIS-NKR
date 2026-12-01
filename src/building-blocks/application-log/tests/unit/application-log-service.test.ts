import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../infrastructure/logging", () => ({
    logger: {
        warn: vi.fn(),
        error: vi.fn(),
    },
}));
vi.mock("../../infrastructure/application-log-repository", () => ({
    applicationLogRepository: {
        create: vi.fn(),
    },
}));

import { logger } from "../../../infrastructure/logging";
import { applicationLogService } from "../../application/application-log-service";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "../../domain/application-log-entry";
import { applicationLogRepository } from "../../infrastructure/application-log-repository";

const createLogEntry = vi.mocked(applicationLogRepository.create);
const logWarn = vi.mocked(logger.warn);
const logError = vi.mocked(logger.error);

const validUserId = "11111111-1111-7111-8111-111111111111";
const invalidUserId = "not-a-uuid";

beforeEach(() => {
    vi.clearAllMocks();
    createLogEntry.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("applicationLogService", () => {
    describe("log", () => {
        describe("success", () => {
            it("persists a valid entry with the given context and ip address", async () => {
                // Arrange
                const moduleType = applicationLogModuleType.procedure;
                const operationType =
                    applicationLogOperationType.createProcedure;
                const context = { procedureId: "42" };
                const ipAddress = "203.0.113.7";

                // Act
                await applicationLogService.log({
                    moduleType,
                    operationType,
                    createdByUserId: validUserId,
                    ipAddress,
                    context,
                });

                // Assert
                expect(createLogEntry).toHaveBeenCalledTimes(1);
                expect(createLogEntry).toHaveBeenCalledWith(
                    expect.objectContaining({
                        moduleType,
                        operationType,
                        createdByUserId: validUserId,
                        ipAddress,
                        context,
                    }),
                );
                expect(logWarn).not.toHaveBeenCalled();
                expect(logError).not.toHaveBeenCalled();
            });
        });

        describe("failure", () => {
            it("logs a warning and skips persistence for an invalid entry", async () => {
                // Arrange
                const moduleType = applicationLogModuleType.procedure;
                const operationType =
                    applicationLogOperationType.createProcedure;

                // Act
                await applicationLogService.log({
                    moduleType,
                    operationType,
                    createdByUserId: invalidUserId,
                });

                // Assert
                expect(createLogEntry).not.toHaveBeenCalled();
                expect(logWarn).toHaveBeenCalledWith(
                    "Failed to create application log entry",
                    expect.objectContaining({
                        moduleType,
                        operationType,
                        createdByUserId: invalidUserId,
                        error: expect.objectContaining({
                            issues: expect.any(Array),
                        }),
                    }),
                );
                expect(logError).not.toHaveBeenCalled();
            });

            it("logs an error and does not rethrow when persistence fails", async () => {
                // Arrange
                const moduleType = applicationLogModuleType.procedure;
                const operationType =
                    applicationLogOperationType.createProcedure;
                const persistenceError = new Error("database unavailable");
                createLogEntry.mockRejectedValue(persistenceError);

                // Act
                const logPromise = applicationLogService.log({
                    moduleType,
                    operationType,
                    createdByUserId: validUserId,
                });

                // Assert
                await expect(logPromise).resolves.toBeUndefined();
                expect(logError).toHaveBeenCalledWith(
                    persistenceError,
                    "Error writing application log entry",
                    {
                        moduleType,
                        operationType,
                        createdByUserId: validUserId,
                    },
                );
                expect(logWarn).not.toHaveBeenCalled();
            });
        });
    });
});
