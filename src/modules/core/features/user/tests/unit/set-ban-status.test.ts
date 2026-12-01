import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { sessionRepository } from "../../../authentication/infrastructure/session-repository";
import { setBanStatusUseCase } from "../../application/set-ban-status/set-ban-status";
import { User } from "../../domain/user";
import { userRepository } from "../../infrastructure/user-repository";

const mocks = vi.hoisted(() => ({
    prepareCurrentUserOperationLog: vi.fn(),
    executeInTransaction: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal()),
    prepareCurrentUserOperationLog: mocks.prepareCurrentUserOperationLog,
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal()),
        executeInTransaction: mocks.executeInTransaction,
    }),
);

vi.mock("../../../authentication/infrastructure/session-repository", () => ({
    sessionRepository: {
        deleteAllForUser: vi.fn(),
    },
}));

vi.mock("../../infrastructure/user-repository", () => ({
    userRepository: {
        findByIdForUpdate: vi.fn(),
        update: vi.fn(),
    },
}));

const userId = "11111111-1111-7111-8111-111111111111";
const currentUserId = "22222222-2222-7222-8222-222222222222";

const writeLogMock = vi.fn();

function createUser(isBanned: boolean): User {
    return new User({
        id: userId,
        firstName: "Initial",
        middleName: null,
        lastName: "User",
        uniqueIdentificationNumberHash: null,
        email: "user@example.test",
        emailVerified: true,
        imageUrl: null,
        imageDocumentId: null,
        culture: "bg",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        workPosition: null,
        phone: null,
        banned: isBanned,
        bannedAt: isBanned ? new Date("2026-05-01T00:00:00.000Z") : null,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.prepareCurrentUserOperationLog.mockResolvedValue(writeLogMock);
    mocks.executeInTransaction.mockImplementation(
        async (run: () => Promise<void>) => run(),
    );
});

describe("setBanStatusUseCase", () => {
    describe("success", () => {
        it("bans the user, ends the user's sessions and writes the log inside a transaction", async () => {
            // Arrange
            const user = createUser(false);
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(user);
            const isBanned = true;

            // Act
            const result = await setBanStatusUseCase({
                userId,
                isBanned,
                currentUserId,
            });

            // Assert
            expectSuccessResult(result);
            expect(user.banned).toBe(isBanned);
            expect(mocks.executeInTransaction).toHaveBeenCalledTimes(1);
            expect(userRepository.update).toHaveBeenCalledWith(user);
            expect(sessionRepository.deleteAllForUser).toHaveBeenCalledWith(
                userId,
            );
            expect(writeLogMock).toHaveBeenCalledWith({ userId, isBanned });
        });

        it("unbans the user without ending its sessions", async () => {
            // Arrange
            const user = createUser(true);
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(user);
            const isBanned = false;

            // Act
            const result = await setBanStatusUseCase({
                userId,
                isBanned,
                currentUserId,
            });

            // Assert
            expectSuccessResult(result);
            expect(user.banned).toBe(isBanned);
            expect(userRepository.update).toHaveBeenCalledWith(user);
            expect(sessionRepository.deleteAllForUser).not.toHaveBeenCalled();
            expect(writeLogMock).toHaveBeenCalledWith({ userId, isBanned });
        });
    });

    describe("failure", () => {
        it("refuses to ban the current user", async () => {
            // Arrange
            const isBanned = true;

            // Act
            const result = await setBanStatusUseCase({
                userId: currentUserId,
                isBanned,
                currentUserId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.core.systemUsers.errors.cannotBlockSelf,
            );
            expect(userRepository.findByIdForUpdate).not.toHaveBeenCalled();
            expect(userRepository.update).not.toHaveBeenCalled();
        });

        it("reports a user that does not exist", async () => {
            // Arrange
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(null);
            const isBanned = true;

            // Act
            const result = await setBanStatusUseCase({
                userId,
                isBanned,
                currentUserId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.notFound);
            expect(userRepository.update).not.toHaveBeenCalled();
            expect(sessionRepository.deleteAllForUser).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("returns the failure of the domain rule without persisting the user", async () => {
            // Arrange
            const domainFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.core.systemUsers.errors.cannotBlockSelf,
            });
            const user = createUser(false);
            vi.spyOn(user, "setBanned").mockReturnValue(domainFailure);
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(user);
            const isBanned = true;

            // Act
            const result = await setBanStatusUseCase({
                userId,
                isBanned,
                currentUserId,
            });

            // Assert
            expect(result).toBe(domainFailure);
            expect(userRepository.update).not.toHaveBeenCalled();
            expect(sessionRepository.deleteAllForUser).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
