import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../infrastructure/authorization/authorization-service", () => ({
    authorizationService: {
        getCurrentUserContext: vi.fn(),
    },
}));
vi.mock("../../../infrastructure/http/request-ip", () => ({
    getRequestIpAddress: vi.fn(),
}));
vi.mock("../../infrastructure/application-log-repository", () => ({
    applicationLogRepository: {
        create: vi.fn(),
    },
}));

import { authorizationService } from "../../../infrastructure/authorization/authorization-service";
import { getRequestIpAddress } from "../../../infrastructure/http/request-ip";
import { applicationLogActorContext } from "../../application/application-log-actor-context";
import {
    logCurrentUserOperation,
    prepareCurrentUserOperationLog,
} from "../../application/log-current-user-operation";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "../../domain/application-log-entry";
import { applicationLogRepository } from "../../infrastructure/application-log-repository";

const getCurrentUserContext = vi.mocked(
    authorizationService.getCurrentUserContext,
);
const getRequestIpAddressMock = vi.mocked(getRequestIpAddress);
const createLogEntry = vi.mocked(applicationLogRepository.create);

const validUserId = "11111111-1111-7111-8111-111111111111";

beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUserContext.mockResolvedValue(null);
    getRequestIpAddressMock.mockResolvedValue(null);
});

describe("logCurrentUserOperation", () => {
    describe("success", () => {
        it("writes the entry with the ambient actor without consulting the session", async () => {
            // Arrange
            const actor = { userId: validUserId, ipAddress: "203.0.113.7" };
            const moduleType = applicationLogModuleType.procedure;
            const operationType = applicationLogOperationType.createProcedure;
            const context = { procedureId: "42" };

            // Act
            await applicationLogActorContext.runWithActor(actor, () =>
                logCurrentUserOperation({
                    moduleType,
                    operationType,
                    context,
                }),
            );

            // Assert
            expect(getCurrentUserContext).not.toHaveBeenCalled();
            expect(getRequestIpAddressMock).not.toHaveBeenCalled();
            expect(createLogEntry).toHaveBeenCalledTimes(1);
            expect(createLogEntry).toHaveBeenCalledWith(
                expect.objectContaining({
                    moduleType,
                    operationType,
                    createdByUserId: actor.userId,
                    ipAddress: actor.ipAddress,
                    context,
                }),
            );
        });
    });

    describe("failure", () => {
        it("rejects an operation whose ambient actor carries an invalid user id", async () => {
            // Arrange
            const operationType = applicationLogOperationType.createProcedure;
            const invalidActor = { userId: "not-a-uuid", ipAddress: null };

            // Act
            const logPromise = applicationLogActorContext.runWithActor(
                invalidActor,
                () =>
                    logCurrentUserOperation({
                        moduleType: applicationLogModuleType.procedure,
                        operationType,
                    }),
            );

            // Assert
            await expect(logPromise).rejects.toThrow(operationType);
            expect(createLogEntry).not.toHaveBeenCalled();
        });

        it("rejects an operation logged without an ambient actor and without a session user", async () => {
            // Arrange
            const operationType = applicationLogOperationType.completeProcedure;

            // Act
            const logPromise = logCurrentUserOperation({
                moduleType: applicationLogModuleType.procedure,
                operationType,
            });

            // Assert
            await expect(logPromise).rejects.toThrow(operationType);
            expect(createLogEntry).not.toHaveBeenCalled();
        });
    });
});

describe("prepareCurrentUserOperationLog", () => {
    describe("success", () => {
        it("resolves the actor before the returned writer is invoked", async () => {
            // Arrange
            getCurrentUserContext.mockResolvedValue({
                id: validUserId,
            } as Awaited<ReturnType<typeof getCurrentUserContext>>);
            getRequestIpAddressMock.mockResolvedValue("203.0.113.9");
            const moduleType = applicationLogModuleType.organization;
            const operationType =
                applicationLogOperationType.updateOrganizationStatus;

            // Act
            const writeLog = await prepareCurrentUserOperationLog({
                moduleType,
                operationType,
            });

            // Assert
            expect(getCurrentUserContext).toHaveBeenCalledTimes(1);
            expect(createLogEntry).not.toHaveBeenCalled();

            await writeLog({ organizationId: "42" });

            expect(getCurrentUserContext).toHaveBeenCalledTimes(1);
            expect(createLogEntry).toHaveBeenCalledWith(
                expect.objectContaining({
                    moduleType,
                    operationType,
                    createdByUserId: validUserId,
                    ipAddress: "203.0.113.9",
                    context: { organizationId: "42" },
                }),
            );
        });
    });

    describe("failure", () => {
        it("rejects before any write when neither an ambient actor nor a session user resolves", async () => {
            // Arrange
            const operationType = applicationLogOperationType.completeProcedure;

            // Act
            const logPromise = prepareCurrentUserOperationLog({
                moduleType: applicationLogModuleType.procedure,
                operationType,
            });

            // Assert
            await expect(logPromise).rejects.toThrow(operationType);
            expect(createLogEntry).not.toHaveBeenCalled();
        });
    });
});
