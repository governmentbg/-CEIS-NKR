import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    createCredentialUserMock,
    getUniqueIdentificationNumberHashMock,
    hashPasswordMock,
    logCurrentUserOperationMock,
    runWithActorMock,
} = vi.hoisted(() => ({
    createCredentialUserMock: vi.fn(),
    getUniqueIdentificationNumberHashMock: vi.fn(),
    hashPasswordMock: vi.fn(),
    logCurrentUserOperationMock: vi.fn(),
    runWithActorMock: vi.fn(),
}));

vi.mock("better-auth/crypto", () => ({
    hashPassword: hashPasswordMock,
}));

vi.mock("@/building-blocks/infrastructure/authentication", () => ({
    getUniqueIdentificationNumberHash: getUniqueIdentificationNumberHashMock,
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
    registerAuditActorSessionResolver: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    applicationLogActorContext: {
        runWithActor: runWithActorMock,
    },
    logCurrentUserOperation: logCurrentUserOperationMock,
}));

vi.mock("../../infrastructure/user-repository", () => ({
    userRepository: {
        createCredentialUser: createCredentialUserMock,
    },
}));

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { registerWithEmailAndPasswordUseCase } from "../../application/register";

const email = "citizen@example.test";
const password = "correct-horse-battery";
const uniqueIdentificationNumber = "1234567890";
const ipAddress = "203.0.113.9";
const userId = "01970000-0000-7000-8000-000000000091";
const passwordHash = "hashed:correct-horse-battery";
const uniqueIdentificationNumberHash = "uin-hash-1234567890";

function buildInput() {
    return { email, password, uniqueIdentificationNumber, ipAddress };
}

beforeEach(() => {
    vi.clearAllMocks();
    hashPasswordMock.mockResolvedValue(passwordHash);
    getUniqueIdentificationNumberHashMock.mockReturnValue(
        uniqueIdentificationNumberHash,
    );
    createCredentialUserMock.mockResolvedValue(userId);
    runWithActorMock.mockImplementation(
        (_actor: unknown, work: () => unknown) => work(),
    );
    logCurrentUserOperationMock.mockResolvedValue(undefined);
});

describe("registerWithEmailAndPasswordUseCase", () => {
    describe("success", () => {
        it("creates the credential user and logs the registration as that user", async () => {
            // Arrange
            const input = buildInput();

            // Act
            const result = await registerWithEmailAndPasswordUseCase(input);

            // Assert
            expectSuccessResult(result);
            expect(hashPasswordMock).toHaveBeenCalledWith(password);
            expect(getUniqueIdentificationNumberHashMock).toHaveBeenCalledWith(
                uniqueIdentificationNumber,
            );
            expect(createCredentialUserMock).toHaveBeenCalledWith({
                email,
                passwordHash,
                uniqueIdentificationNumberHash,
            });
            expect(runWithActorMock).toHaveBeenCalledWith(
                { userId, ipAddress },
                expect.any(Function),
            );
            expect(logCurrentUserOperationMock).toHaveBeenCalledWith({
                moduleType: applicationLogModuleType.user,
                operationType: applicationLogOperationType.register,
                context: { userId },
            });
        });
    });

    describe("failure", () => {
        it("returns a registration failure when the credential user cannot be created", async () => {
            // Arrange
            const input = buildInput();
            createCredentialUserMock.mockRejectedValue(
                new Error("unique constraint violated"),
            );

            // Act
            const result = await registerWithEmailAndPasswordUseCase(input);

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.core.auth.registrationFailed,
            );
            expect(logCurrentUserOperationMock).not.toHaveBeenCalled();
        });
    });
});
