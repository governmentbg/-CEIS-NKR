import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
    headers: vi.fn(),
}));
vi.mock("@/building-blocks/infrastructure/authentication/better-auth", () => ({
    getAuth: vi.fn(),
}));

import { headers } from "next/headers";
import { str } from "../../../../application/localization";
import type { CultureType } from "../../../../domain/culture-type";
import { failureKind, success } from "../../../../domain/result";
import { getAuth } from "../../../authentication/better-auth";
import { userService } from "../../user-service";

const updateUserApi = vi.fn();
const headersMock = vi.mocked(headers);

const currentHeaders = new Headers({ cookie: "session=current" });
const profile = {
    culture: "bg" as CultureType,
    firstName: "Иван",
    lastName: "Петров",
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAuth).mockReturnValue({
        api: { updateUser: updateUserApi },
    } as never);
    headersMock.mockResolvedValue(currentHeaders);
});

describe("userService", () => {
    describe("updateCurrentUser", () => {
        describe("success", () => {
            it("updates the current user with the profile name, last name and culture", async () => {
                // Arrange
                updateUserApi.mockResolvedValue({});

                // Act
                const result = await userService.updateCurrentUser(profile);

                // Assert
                expect(updateUserApi).toHaveBeenCalledWith({
                    body: {
                        culture: profile.culture,
                        lastName: profile.lastName,
                        name: profile.firstName,
                    },
                    headers: currentHeaders,
                });
                expect(result).toEqual(success());
            });
        });

        describe("failure", () => {
            it("returns a state failure when Better Auth rejects the update", async () => {
                // Arrange
                updateUserApi.mockRejectedValue(new Error("update rejected"));

                // Act
                const result = await userService.updateCurrentUser(profile);

                // Assert
                expect(result).toEqual({
                    isSuccess: false,
                    error: {
                        kind: failureKind.state,
                        messageKeyword: str.core.userProfile.updateFailed,
                    },
                });
            });
        });
    });
});
