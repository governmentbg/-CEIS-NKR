import { describe, expect, it } from "vitest";

import { resolveLoginReturnUrl } from "../../application/return-url";

describe("resolveLoginReturnUrl", () => {
    describe("success", () => {
        it("keeps a same-site path as the return url", () => {
            // Arrange
            const returnUrl = "/procedures/42";

            // Act
            const resolved = resolveLoginReturnUrl(returnUrl);

            // Assert
            expect(resolved).toBe(returnUrl);
        });

        it("ignores a value that is not text and falls back to the default return url", () => {
            // Arrange
            const fileEntry = new File(["x"], "return.txt");

            // Act
            const resolved = resolveLoginReturnUrl(fileEntry);

            // Assert
            expect(resolved).toBe(resolveLoginReturnUrl(null));
        });
    });
});
