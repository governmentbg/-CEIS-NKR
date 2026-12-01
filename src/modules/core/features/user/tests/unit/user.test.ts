import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectSuccessResult } from "@/tests/default-assertions";
import { UserProfileImageUpdatedEvent } from "../../domain/domain-events";
import {
    type UpdateProfileImageInput,
    type UpdateProfileInput,
    User,
    type UserProps,
} from "../../domain/user";

function buildUser(overrides: Partial<UserProps> = {}): User {
    return new User({
        id: "11111111-1111-7111-8111-111111111111",
        firstName: "Initial",
        middleName: "Middle",
        lastName: "Initial Last",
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
        ...overrides,
    });
}

describe("User.setBanned", () => {
    const now = new Date("2026-06-12T10:30:00.000Z");

    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(now);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("success", () => {
        it("bans the user and stamps bannedAt with the current time", () => {
            // Arrange
            const user = buildUser({ banned: false, bannedAt: null });

            // Act
            const result = user.setBanned(true);

            // Assert
            expectSuccessResult(result);
            expect(user.banned).toBe(true);
            expect(user.bannedAt).toEqual(now);
        });

        it("unbans the user and clears bannedAt", () => {
            // Arrange
            const user = buildUser({
                banned: true,
                bannedAt: new Date("2026-05-01T00:00:00.000Z"),
            });

            // Act
            const result = user.setBanned(false);

            // Assert
            expectSuccessResult(result);
            expect(user.banned).toBe(false);
            expect(user.bannedAt).toBeNull();
        });
    });
});

describe("User.updateProfile", () => {
    describe("success", () => {
        it("overwrites the editable profile fields and preserves the rest", () => {
            // Arrange
            const user = buildUser();
            const initialId = user.id;
            const input: UpdateProfileInput = {
                email: "updated@example.com",
                culture: "en",
                firstName: "Updated First",
                lastName: "Updated Last",
                middleName: "Updated Middle",
                phone: "+359888123456",
                workPosition: "Registrar",
            };

            // Act
            const result = user.updateProfile(input);

            // Assert
            expectSuccessResult(result);
            expect(user.culture).toBe(input.culture);
            expect(user.firstName).toBe(input.firstName);
            expect(user.lastName).toBe(input.lastName);
            expect(user.middleName).toBe(input.middleName);
            expect(user.phone).toBe(input.phone);
            expect(user.workPosition).toBe(input.workPosition);
            expect(user.id).toBe(initialId);
            expect(user.email).toBe(input.email);
        });

        it("keeps the email verification when the email address is unchanged", () => {
            // Arrange
            const user = buildUser({ emailVerified: true });
            const input: UpdateProfileInput = {
                email: user.email,
                culture: "bg",
                firstName: "Updated First",
                lastName: "Updated Last",
                middleName: null,
                phone: null,
                workPosition: null,
            };

            // Act
            const result = user.updateProfile(input);

            // Assert
            expectSuccessResult(result);
            expect(user.emailVerified).toBe(true);
            expect(user.email).toBe(input.email);
        });
    });
});

describe("User.changeCulture", () => {
    describe("success", () => {
        it("switches the culture and preserves the profile fields", () => {
            // Arrange
            const user = buildUser({ culture: "bg" });
            const initialFirstName = user.firstName;
            const initialEmail = user.email;
            const culture = "en";

            // Act
            const result = user.changeCulture(culture);

            // Assert
            expectSuccessResult(result);
            expect(user.culture).toBe(culture);
            expect(user.firstName).toBe(initialFirstName);
            expect(user.email).toBe(initialEmail);
        });
    });
});

describe("User.updateProfileImage", () => {
    describe("success", () => {
        it("replaces the image and emits an event carrying the old and new document ids", () => {
            // Arrange
            const oldImageDocumentId = "22222222-2222-7222-8222-222222222222";
            const user = buildUser({
                imageDocumentId: oldImageDocumentId,
                imageUrl: "https://cdn.example.test/old.png",
            });
            const input: UpdateProfileImageInput = {
                imageDocumentId: "33333333-3333-7333-8333-333333333333",
                imageUrl: "https://cdn.example.test/new.png",
            };

            // Act
            const result = user.updateProfileImage(input);

            // Assert
            expect(user.imageDocumentId).toBe(input.imageDocumentId);
            expect(user.imageUrl).toBe(input.imageUrl);
            expect(result.domainEvents).toHaveLength(1);
            expect(result.domainEvents[0]?.type).toBe(
                UserProfileImageUpdatedEvent.type,
            );
            expect(result.domainEvents[0]?.payload).toEqual({
                newImageDocumentId: input.imageDocumentId,
                oldImageDocumentId,
                userId: user.id,
            });
        });

        it("carries a null old document id when the user had no image", () => {
            // Arrange
            const user = buildUser({
                imageDocumentId: null,
                imageUrl: null,
            });
            const input: UpdateProfileImageInput = {
                imageDocumentId: "33333333-3333-7333-8333-333333333333",
                imageUrl: "https://cdn.example.test/new.png",
            };

            // Act
            const result = user.updateProfileImage(input);

            // Assert
            expect(result.domainEvents[0]?.payload).toEqual({
                newImageDocumentId: input.imageDocumentId,
                oldImageDocumentId: null,
                userId: user.id,
            });
        });
    });
});
