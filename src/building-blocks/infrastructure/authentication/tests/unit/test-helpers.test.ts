import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuth } from "../../better-auth";
import { getAuthTestHelpers } from "../../test-helpers";

vi.mock("../../better-auth", () => ({
    getAuth: vi.fn(),
}));

const getAuthMock = vi.mocked(getAuth);

const authTestHelpers = {
    createUser: vi.fn(),
    saveUser: vi.fn(),
    addMember: vi.fn(),
    getAuthHeaders: vi.fn(),
};

afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
});

describe("getAuthTestHelpers", () => {
    describe("success", () => {
        it("returns the testUtils helpers the auth instance exposes", async () => {
            // Arrange
            vi.stubEnv("NODE_ENV", "test");
            getAuthMock.mockReturnValue({
                $context: Promise.resolve({ test: authTestHelpers }),
            } as unknown as ReturnType<typeof getAuth>);

            // Act
            const result = await getAuthTestHelpers();

            // Assert
            expect(result).toBe(authTestHelpers);
        });
    });

    describe("failure", () => {
        it("throws outside the testing environment", async () => {
            // Arrange
            vi.stubEnv("NODE_ENV", "development");

            // Act
            const act = getAuthTestHelpers();

            // Assert
            await expect(act).rejects.toThrow(
                "Auth test helpers are only available in the testing environment.",
            );
            expect(getAuthMock).not.toHaveBeenCalled();
        });

        it("throws when the testUtils plugin is not enabled", async () => {
            // Arrange
            vi.stubEnv("NODE_ENV", "test");
            getAuthMock.mockReturnValue({
                $context: Promise.resolve({}),
            } as unknown as ReturnType<typeof getAuth>);

            // Act
            const act = getAuthTestHelpers();

            // Assert
            await expect(act).rejects.toThrow(
                "better-auth testUtils plugin is not enabled.",
            );
        });
    });
});
