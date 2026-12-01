import { afterEach, describe, expect, it, vi } from "vitest";

import { getAuthMode, isDevelopmentAuthMode, isSamlAuthMode } from "../../mode";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getAuthMode", () => {
    describe("success", () => {
        it("returns the configured development mode", () => {
            // Arrange
            const configuredMode = "development";
            vi.stubEnv("AUTH_MODE", configuredMode);

            // Act
            const result = getAuthMode();

            // Assert
            expect(result).toBe(configuredMode);
        });

        it("returns the configured saml mode", () => {
            // Arrange
            const configuredMode = "saml";
            vi.stubEnv("AUTH_MODE", configuredMode);

            // Act
            const result = getAuthMode();

            // Assert
            expect(result).toBe(configuredMode);
        });

        it("returns saml for an unrecognized configured value outside development", () => {
            // Arrange
            vi.stubEnv("AUTH_MODE", "password");

            // Act
            const result = getAuthMode();

            // Assert
            expect(result).toBe("saml");
        });

        it("returns saml when no mode is configured outside development", () => {
            // Arrange
            vi.stubEnv("AUTH_MODE", undefined);

            // Act
            const result = getAuthMode();

            // Assert
            expect(result).toBe("saml");
        });

        it("returns development when no mode is configured in the development environment", () => {
            // Arrange
            vi.stubEnv("AUTH_MODE", undefined);
            vi.stubEnv("NODE_ENV", "development");

            // Act
            const result = getAuthMode();

            // Assert
            expect(result).toBe("development");
        });
    });
});

describe("isDevelopmentAuthMode", () => {
    describe("success", () => {
        it("returns true in the development mode", () => {
            // Arrange
            vi.stubEnv("AUTH_MODE", "development");

            // Act
            const result = isDevelopmentAuthMode();

            // Assert
            expect(result).toBe(true);
        });

        it("returns false in the saml mode", () => {
            // Arrange
            vi.stubEnv("AUTH_MODE", "saml");

            // Act
            const result = isDevelopmentAuthMode();

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("isSamlAuthMode", () => {
    describe("success", () => {
        it("returns true in the saml mode", () => {
            // Arrange
            vi.stubEnv("AUTH_MODE", "saml");

            // Act
            const result = isSamlAuthMode();

            // Assert
            expect(result).toBe(true);
        });

        it("returns false in the development mode", () => {
            // Arrange
            vi.stubEnv("AUTH_MODE", "development");

            // Act
            const result = isSamlAuthMode();

            // Assert
            expect(result).toBe(false);
        });
    });
});
