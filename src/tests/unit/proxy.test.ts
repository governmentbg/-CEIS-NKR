import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/infrastructure/authorization", () => ({
    authorizationService: { getCurrentUserContext: vi.fn() },
}));

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { proxy } from "@/proxy";

const getCurrentUserContext = vi.mocked(
    authorizationService.getCurrentUserContext,
);

const origin = "http://localhost";
const activeUser = {
    activeOrganizationId: "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b",
    activeOrganizationType: "Concedent",
} as never;
const userWithoutOrganization = {
    activeOrganizationId: null,
    activeOrganizationType: null,
} as never;

function requestFor(path: string): NextRequest {
    return new NextRequest(`${origin}${path}`);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("proxy", () => {
    describe("success", () => {
        it("lets a signed-in user with an active organization through", async () => {
            // Arrange
            getCurrentUserContext.mockResolvedValue(activeUser);

            // Act
            const response = await proxy(requestFor("/concedent/organization"));

            // Assert
            expect(response.headers.get("x-middleware-next")).toBe("1");
            expect(response.headers.get("location")).toBeNull();
        });

        it("lets a signed-in user without an organization accept an invitation", async () => {
            // Arrange
            getCurrentUserContext.mockResolvedValue(userWithoutOrganization);

            // Act
            const response = await proxy(requestFor("/invitation-accept/abc"));

            // Assert
            expect(response.headers.get("x-middleware-next")).toBe("1");
        });

        it("redirects a signed-out visitor to login with the requested path as the return url", async () => {
            // Arrange
            getCurrentUserContext.mockResolvedValue(null);

            // Act
            const response = await proxy(
                requestFor("/concedent/organization?tab=procedures"),
            );

            // Assert
            const location = new URL(response.headers.get("location") ?? "");
            expect(location.pathname).toBe("/login");
            expect(location.searchParams.get("returnUrl")).toBe(
                "/concedent/organization?tab=procedures",
            );
        });

        it("redirects a signed-in user without an active organization to the no-organization page", async () => {
            // Arrange
            getCurrentUserContext.mockResolvedValue(userWithoutOrganization);

            // Act
            const response = await proxy(requestFor("/concedent/organization"));

            // Assert
            expect(
                new URL(response.headers.get("location") ?? "").pathname,
            ).toBe("/no-organization");
        });
    });
});
