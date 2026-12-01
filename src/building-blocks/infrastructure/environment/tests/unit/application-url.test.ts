import { afterEach, describe, expect, it, vi } from "vitest";

import { createApplicationUrl } from "../../application-url";

describe("createApplicationUrl", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    describe("success", () => {
        it("keeps the path prefix of a base URL without a trailing slash", () => {
            // Arrange
            const baseUrl = "https://registry.example.test/nkr";
            vi.stubEnv("APP_BASE_URL", baseUrl);

            // Act
            const url = createApplicationUrl("/procedures/123");

            // Assert
            expect(url).toBe(`${baseUrl}/procedures/123`);
        });

        it("keeps the path prefix of a base URL with a trailing slash", () => {
            // Arrange
            const baseUrl = "https://registry.example.test/nkr/";
            vi.stubEnv("APP_BASE_URL", baseUrl);

            // Act
            const url = createApplicationUrl("/procedures/123");

            // Assert
            expect(url).toBe(`${baseUrl}procedures/123`);
        });
    });
});
