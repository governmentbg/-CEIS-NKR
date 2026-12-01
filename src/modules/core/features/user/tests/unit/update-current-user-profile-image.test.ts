import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { updateCurrentUserProfileImage } from "../../application/update-current-user-profile-image/update-current-user-profile-image";
import { UserProfileImageUpdatedEvent } from "../../domain/domain-events";
import { User } from "../../domain/user";
import { userRepository } from "../../infrastructure/user-repository";

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: async (run: () => Promise<void>) => run(),
}));

vi.mock("@/building-blocks/infrastructure/domain-events", () => ({
    queuedDomainEventDispatcher: {
        dispatchMany: vi.fn(),
    },
}));

vi.mock("../../infrastructure/user-repository", () => ({
    userRepository: {
        findByIdForUpdate: vi.fn(),
        update: vi.fn(),
    },
}));

const userId = "11111111-1111-7111-8111-111111111111";
const imageDocumentId = "33333333-3333-7333-8333-333333333333";
const imageUrl = "/documents/33333333-3333-7333-8333-333333333333";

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

describe("updateCurrentUserProfileImage", () => {
    describe("success", () => {
        it("updates the user's image, dispatches the domain events and returns the image url", async () => {
            // Arrange
            const user = buildUser();
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(user);

            // Act
            const result = await updateCurrentUserProfileImage({
                imageDocumentId,
                imageUrl,
                userId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ imageUrl });
            expect(user.imageDocumentId).toBe(imageDocumentId);
            expect(user.imageUrl).toBe(imageUrl);
            expect(userRepository.update).toHaveBeenCalledWith(user);
            expect(
                queuedDomainEventDispatcher.dispatchMany,
            ).toHaveBeenCalledWith([
                expect.objectContaining({
                    type: UserProfileImageUpdatedEvent.type,
                    payload: expect.objectContaining({
                        userId,
                        newImageDocumentId: imageDocumentId,
                        oldImageDocumentId: null,
                    }),
                }),
            ]);
        });
    });

    describe("failure", () => {
        it("reports a user that does not exist without changing anything", async () => {
            // Arrange
            vi.mocked(userRepository.findByIdForUpdate).mockResolvedValue(null);

            // Act
            const result = await updateCurrentUserProfileImage({
                imageDocumentId,
                imageUrl,
                userId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.notFound);
            expect(result.error.messageKeyword).toBe(
                str.core.userProfile.updateImageFailed,
            );
            expect(userRepository.update).not.toHaveBeenCalled();
            expect(
                queuedDomainEventDispatcher.dispatchMany,
            ).not.toHaveBeenCalled();
        });
    });
});
