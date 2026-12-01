import { describe, expect, it } from "vitest";

import { toSafeReturnUrl } from "../../safe-return-url";

const unsafeValues = [
    ["an absolute url", "https://evil.example.bg/steal"],
    ["a protocol-relative url", "//evil.example.bg/steal"],
    ["a backslash-prefixed url", "/\\evil.example.bg/steal"],
    ["a scheme without a host", "javascript:alert(1)"],
    ["a bare path segment", "redirect"],
    ["an empty value", ""],
    ["null", null],
    ["undefined", undefined],
] as const;

describe("toSafeReturnUrl", () => {
    describe("success", () => {
        it("keeps a local path", () => {
            // Arrange
            const returnUrl =
                "/invitation-accept/11111111-1111-7111-8111-111111111111";

            // Act
            const result = toSafeReturnUrl(returnUrl);

            // Assert
            expect(result).toBe(returnUrl);
        });

        it("keeps a local path carrying a query string", () => {
            // Arrange
            const returnUrl = "/procedures?page=2";

            // Act
            const result = toSafeReturnUrl(returnUrl);

            // Assert
            expect(result).toBe(returnUrl);
        });

        it("trims surrounding whitespace", () => {
            // Arrange
            const returnUrl = "/redirect";

            // Act
            const result = toSafeReturnUrl(`  ${returnUrl}  `);

            // Assert
            expect(result).toBe(returnUrl);
        });

        it.each(unsafeValues)(
            "falls back to the root path for %s",
            (_description, value) => {
                // Arrange
                const fallbackReturnUrl = "/";

                // Act
                const result = toSafeReturnUrl(value);

                // Assert
                expect(result).toBe(fallbackReturnUrl);
            },
        );
    });
});
