import { afterEach, describe, expect, it, vi } from "vitest";

import {
    getInvitationIdFromReturnUrl,
    isInvitationReturnUrl,
} from "../../invitation-return-url";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getInvitationIdFromReturnUrl", () => {
    describe("success", () => {
        it("returns an unencoded invitation ID", () => {
            // Arrange
            const invitationId = "invitation-123";
            const returnUrl = `/invitation-accept/${invitationId}`;

            // Act
            const result = getInvitationIdFromReturnUrl(returnUrl);

            // Assert
            expect(result).toBe(invitationId);
        });

        it("returns a decoded invitation ID", () => {
            // Arrange
            const invitationId = "invitation id";
            const returnUrl = `/invitation-accept/${encodeURIComponent(invitationId)}`;

            // Act
            const result = getInvitationIdFromReturnUrl(returnUrl);

            // Assert
            expect(result).toBe(invitationId);
        });

        it.each(["%", "%ZZ", "%E0%A4%A"])(
            "returns null for malformed encoding %s",
            (malformedInvitationId) => {
                // Arrange
                const returnUrl = `/invitation-accept/${malformedInvitationId}`;

                // Act
                const result = getInvitationIdFromReturnUrl(returnUrl);

                // Assert
                expect(result).toBeNull();
            },
        );

        it("returns null for a traversal path that normalizes outside the invitation prefix", () => {
            // Arrange
            const returnUrl = "/invitation-accept/../dashboard";

            // Act
            const result = getInvitationIdFromReturnUrl(returnUrl);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the return url carries an empty invitation ID", () => {
            // Arrange
            const returnUrl = "/invitation-accept/";

            // Act
            const result = getInvitationIdFromReturnUrl(returnUrl);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a missing return url", () => {
            // Arrange
            const returnUrl = null;

            // Act
            const result = getInvitationIdFromReturnUrl(returnUrl);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the application base URL is malformed", () => {
            // Arrange
            vi.stubEnv("APP_BASE_URL", "not a url");
            const returnUrl = "/invitation-accept/invitation-123";

            // Act
            const result = getInvitationIdFromReturnUrl(returnUrl);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("isInvitationReturnUrl", () => {
    describe("success", () => {
        it("returns true for the invitation accept page itself", () => {
            // Arrange
            const returnUrl = "/invitation-accept";

            // Act
            const result = isInvitationReturnUrl(returnUrl);

            // Assert
            expect(result).toBe(true);
        });

        it("returns true for an invitation accept page with an invitation ID", () => {
            // Arrange
            const returnUrl = "/invitation-accept/invitation-123";

            // Act
            const result = isInvitationReturnUrl(returnUrl);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for a path outside the invitation accept page", () => {
            // Arrange
            const returnUrl = "/dashboard";

            // Act
            const result = isInvitationReturnUrl(returnUrl);

            // Assert
            expect(result).toBe(false);
        });
    });
});
