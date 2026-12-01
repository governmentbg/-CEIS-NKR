import { describe, expect, it } from "vitest";
import { getCurrentRequestHeaders } from "@/tests/integration/context";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";
import { authenticationService } from "../../../authentication-service";

const appBaseUrl = process.env.APP_BASE_URL;

describe("better-auth admin plugin endpoints", () => {
    describe("failure", () => {
        it("refuses a system administrator granting themselves the admin plugin role", async () => {
            // Arrange
            const { userId } = await signInAsSeededSystemAdministrator();
            const headers = new Headers(getCurrentRequestHeaders());
            headers.set("content-type", "application/json");
            headers.set("origin", appBaseUrl ?? "");

            // Act
            const response =
                await authenticationService.handleAuthenticationRequest(
                    new Request(`${appBaseUrl}/api/auth/admin/set-role`, {
                        body: JSON.stringify({ userId, role: "admin" }),
                        headers,
                        method: "POST",
                    }),
                );

            // Assert
            expect(response.status).toBe(403);
            expect(await response.json()).toMatchObject({
                code: "YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE",
            });
        });
    });
});
