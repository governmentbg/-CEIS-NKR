import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { updateCurrentUserProfileUseCase } from "../../application/update-current-user-profile/update-current-user-profile";
import { User } from "../../domain/user";
import { userRepository } from "../../infrastructure/user-repository";

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: async (run: () => Promise<void>) => run(),
}));

vi.mock("../../infrastructure/user-repository", () => ({
    userRepository: {
        findByIdForUpdate: vi.fn(),
        update: vi.fn(),
    },
}));

const userId = "11111111-1111-7111-8111-111111111111";
const profile = {
    email: "ivan@example.test",
    culture: "en" as const,
    firstName: "Ivan",
    lastName: "Ivanov",
    middleName: null,
    phone: "+359888123456",
    userId,
    workPosition: "Registrar",
};

function buildUser(): User {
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
        banned: false,
        bannedAt: null,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateCurrentUserProfileUseCase", () => {
    describe("success", () => {
        it("applies the profile to the user and persists it", async () => {
            // Arrange
            const user = buildUser();
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(user);

            // Act
            const result = await updateCurrentUserProfileUseCase(profile);

            // Assert
            expectSuccessResult(result);
            expect(userRepository.findByIdForUpdate).toHaveBeenCalledWith(
                userId,
            );
            expect(user.email).toBe(profile.email);
            expect(user.culture).toBe(profile.culture);
            expect(user.firstName).toBe(profile.firstName);
            expect(user.lastName).toBe(profile.lastName);
            expect(user.middleName).toBe(profile.middleName);
            expect(user.phone).toBe(profile.phone);
            expect(user.workPosition).toBe(profile.workPosition);
            expect(userRepository.update).toHaveBeenCalledWith(user);
        });
    });

    describe("failure", () => {
        it("reports a user that does not exist", async () => {
            // Arrange
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(null);

            // Act
            const result = await updateCurrentUserProfileUseCase(profile);

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.notFound);
            expect(result.error.messageKeyword).toBe(
                str.core.userProfile.updateFailed,
            );
            expect(userRepository.update).not.toHaveBeenCalled();
        });

        it("returns the domain rejection without persisting the user", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.validation,
                messageKeyword: str.core.validation.invalid,
            });
            const user = buildUser();
            vi.spyOn(user, "updateProfile").mockReturnValue(rejection);
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(user);

            // Act
            const result = await updateCurrentUserProfileUseCase(profile);

            // Assert
            expect(result).toBe(rejection);
            expect(userRepository.update).not.toHaveBeenCalled();
        });
    });
});
