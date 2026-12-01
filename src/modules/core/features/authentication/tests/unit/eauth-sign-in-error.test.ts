import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { eauthSignInErrorCodes } from "@/building-blocks/infrastructure/authentication";
import { getEauthSignInErrorKeyword } from "../../application/eauth-sign-in-error";

describe("getEauthSignInErrorKeyword", () => {
    describe("success", () => {
        it("returns the keyword for a known error code", () => {
            // Arrange
            const errorCode = eauthSignInErrorCodes.emailAlreadyUsed;

            // Act
            const keyword = getEauthSignInErrorKeyword(errorCode);

            // Assert
            expect(keyword).toBe(str.core.auth.eauthEmailAlreadyUsed);
        });

        it("reads the first code when the query parameter repeats", () => {
            // Arrange
            const errorCodes = [
                eauthSignInErrorCodes.responseRejected,
                eauthSignInErrorCodes.emailMissing,
            ];

            // Act
            const keyword = getEauthSignInErrorKeyword(errorCodes);

            // Assert
            expect(keyword).toBe(str.core.auth.eauthSignInFailed);
        });

        it("returns null when no error code is given", () => {
            // Arrange
            const errorCode = undefined;

            // Act
            const keyword = getEauthSignInErrorKeyword(errorCode);

            // Assert
            expect(keyword).toBeNull();
        });

        it("returns null when the repeated parameter carries no code", () => {
            // Arrange
            const errorCodes: string[] = [];

            // Act
            const keyword = getEauthSignInErrorKeyword(errorCodes);

            // Assert
            expect(keyword).toBeNull();
        });

        it("returns null for an error code the sign-in does not describe", () => {
            // Arrange
            const errorCode = "unknown_code";

            // Act
            const keyword = getEauthSignInErrorKeyword(errorCode);

            // Assert
            expect(keyword).toBeNull();
        });
    });
});
