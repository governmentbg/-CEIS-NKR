import { afterEach, describe, expect, it, vi } from "vitest";

import { authenticationService } from "../../authentication-service";
import { getAuth } from "../../better-auth";

vi.mock("next/headers", () => ({
    headers: vi.fn(),
}));

vi.mock("../../better-auth", () => ({
    getAuth: vi.fn(),
}));

import { headers } from "next/headers";

const headersMock = vi.mocked(headers);
const getAuthMock = vi.mocked(getAuth);

const apiMock = {
    signInEmail: vi.fn(),
    signOut: vi.fn(),
    getSession: vi.fn(),
};
const handlerMock = vi.fn();

const userId = "11111111-1111-7111-8111-111111111111";
const email = "officer@example.test";
const password = "correct-horse-battery";

function useAuthApi(): void {
    getAuthMock.mockReturnValue({
        api: apiMock,
        handler: handlerMock,
    } as unknown as ReturnType<typeof getAuth>);
}

afterEach(() => {
    vi.clearAllMocks();
});

describe("authenticationService", () => {
    describe("success", () => {
        it("hands the request to the auth handler", async () => {
            // Arrange
            useAuthApi();
            const request = new Request(
                "https://registry.example.test/api/auth/session",
            );
            handlerMock.mockResolvedValue(new Response("ok"));

            // Act
            const result =
                await authenticationService.handleAuthenticationRequest(
                    request,
                );

            // Assert
            expect(handlerMock).toHaveBeenCalledWith(request);
            expect(await result.text()).toBe("ok");
        });

        it("signs in with the provided request headers and returns the user's culture and id", async () => {
            // Arrange
            useAuthApi();
            const requestHeaders = new Headers({ "x-test": "1" });
            apiMock.signInEmail.mockResolvedValue({
                user: { id: userId, culture: "en" },
            });

            // Act
            const result =
                await authenticationService.signInWithEmailAndPassword({
                    email,
                    password,
                    requestHeaders,
                });

            // Assert
            expect(apiMock.signInEmail).toHaveBeenCalledWith({
                body: { email, password },
                headers: requestHeaders,
            });
            expect(headersMock).not.toHaveBeenCalled();
            expect(result).toEqual({ id: userId, culture: "en" });
        });

        it("signs in with the current request headers when none are provided", async () => {
            // Arrange
            useAuthApi();
            const currentHeaders = new Headers({ "x-current": "1" });
            headersMock.mockResolvedValue(currentHeaders);
            apiMock.signInEmail.mockResolvedValue({
                user: { id: userId, culture: "bg" },
            });

            // Act
            await authenticationService.signInWithEmailAndPassword({
                email,
                password,
            });

            // Assert
            expect(apiMock.signInEmail).toHaveBeenCalledWith({
                body: { email, password },
                headers: currentHeaders,
            });
        });

        it("falls back to the default culture when the user's stored culture is unsupported", async () => {
            // Arrange
            useAuthApi();
            apiMock.signInEmail.mockResolvedValue({
                user: { id: userId, culture: "fr" },
            });

            // Act
            const result =
                await authenticationService.signInWithEmailAndPassword({
                    email,
                    password,
                    requestHeaders: new Headers(),
                });

            // Assert
            expect(result).toEqual({ id: userId, culture: "bg" });
        });

        it("signs out with the provided request headers", async () => {
            // Arrange
            useAuthApi();
            const requestHeaders = new Headers({ "x-test": "1" });
            apiMock.signOut.mockResolvedValue(undefined);

            // Act
            await authenticationService.signOutCurrentUser(requestHeaders);

            // Assert
            expect(apiMock.signOut).toHaveBeenCalledWith({
                headers: requestHeaders,
            });
            expect(headersMock).not.toHaveBeenCalled();
        });

        it("signs out with the current request headers when none are provided", async () => {
            // Arrange
            useAuthApi();
            const currentHeaders = new Headers({ "x-current": "1" });
            headersMock.mockResolvedValue(currentHeaders);
            apiMock.signOut.mockResolvedValue(undefined);

            // Act
            await authenticationService.signOutCurrentUser();

            // Assert
            expect(apiMock.signOut).toHaveBeenCalledWith({
                headers: currentHeaders,
            });
        });

        it("returns the session's user id for a signed-in request", async () => {
            // Arrange
            useAuthApi();
            const requestHeaders = new Headers();
            apiMock.getSession.mockResolvedValue({
                session: { userId },
            });

            // Act
            const result =
                await authenticationService.getCurrentSessionContext(
                    requestHeaders,
                );

            // Assert
            expect(apiMock.getSession).toHaveBeenCalledWith({
                headers: requestHeaders,
            });
            expect(result).toEqual({ userId });
        });

        it("reads the session from the current request headers when none are provided", async () => {
            // Arrange
            useAuthApi();
            const currentHeaders = new Headers({ "x-current": "1" });
            headersMock.mockResolvedValue(currentHeaders);
            apiMock.getSession.mockResolvedValue({
                session: { userId },
            });

            // Act
            const result =
                await authenticationService.getCurrentSessionContext();

            // Assert
            expect(apiMock.getSession).toHaveBeenCalledWith({
                headers: currentHeaders,
            });
            expect(result).toEqual({ userId });
        });

        it("returns null for a request without a session", async () => {
            // Arrange
            useAuthApi();
            apiMock.getSession.mockResolvedValue(null);

            // Act
            const result = await authenticationService.getCurrentSessionContext(
                new Headers(),
            );

            // Assert
            expect(result).toBeNull();
        });
    });
});
