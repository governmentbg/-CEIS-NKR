import { describe, expect, it } from "vitest";

import {
    AuthorizationError,
    authorizationErrorCode,
} from "../../authorization-error";

describe("AuthorizationError", () => {
    describe("success", () => {
        it("builds an active organization required error carrying its code and message", () => {
            // Arrange
            const message =
                "Current user does not have an active organization.";

            // Act
            const error = AuthorizationError.activeOrganizationRequired();

            // Assert
            expect(error).toBeInstanceOf(AuthorizationError);
            expect(error).toBeInstanceOf(Error);
            expect(error.code).toBe(
                authorizationErrorCode.activeOrganizationRequired,
            );
            expect(error.message).toBe(message);
            expect(error.name).toBe("AuthorizationError");
        });

        it("builds an active user required error carrying its code and message", () => {
            // Arrange
            const message = "Current user is required.";

            // Act
            const error = AuthorizationError.activeUserRequired();

            // Assert
            expect(error).toBeInstanceOf(AuthorizationError);
            expect(error.code).toBe(authorizationErrorCode.activeUserRequired);
            expect(error.message).toBe(message);
            expect(error.name).toBe("AuthorizationError");
        });

        it("builds a permission denied error carrying its code and message", () => {
            // Arrange
            const message =
                "Current user does not have the required permissions.";

            // Act
            const error = AuthorizationError.permissionDenied();

            // Assert
            expect(error).toBeInstanceOf(AuthorizationError);
            expect(error.code).toBe(authorizationErrorCode.permissionDenied);
            expect(error.message).toBe(message);
            expect(error.name).toBe("AuthorizationError");
        });
    });
});
