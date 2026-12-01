import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/authentication", () => ({
    authenticationService: { handleAuthenticationRequest: vi.fn() },
}));

import { authenticationService } from "@/building-blocks/infrastructure/authentication";
import { GET, POST } from "../../route";

const handleAuthenticationRequest = vi.mocked(
    authenticationService.handleAuthenticationRequest,
);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET authentication request", () => {
    describe("success", () => {
        it("hands the request to the authentication service", async () => {
            // Arrange
            const request = new Request("http://localhost/api/auth/session");
            const authenticationResponse = new Response("session");
            handleAuthenticationRequest.mockResolvedValue(
                authenticationResponse,
            );

            // Act
            const response = await GET(request);

            // Assert
            expect(handleAuthenticationRequest).toHaveBeenCalledWith(request);
            expect(response).toBe(authenticationResponse);
        });
    });
});

describe("POST authentication request", () => {
    describe("success", () => {
        it("hands the request to the authentication service", async () => {
            // Arrange
            const request = new Request("http://localhost/api/auth/sign-in", {
                method: "POST",
            });
            const authenticationResponse = new Response("signed-in");
            handleAuthenticationRequest.mockResolvedValue(
                authenticationResponse,
            );

            // Act
            const response = await POST(request);

            // Assert
            expect(handleAuthenticationRequest).toHaveBeenCalledWith(request);
            expect(response).toBe(authenticationResponse);
        });
    });
});
