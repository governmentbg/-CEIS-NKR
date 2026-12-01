import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
    hashSubscriptionConfirmationCode,
    subscriptionConfirmationCodeMatches,
} from "../../infrastructure/subscription-confirmation-code-hash";

describe("hashSubscriptionConfirmationCode", () => {
    describe("success", () => {
        it("returns the same hash for the same email and code", () => {
            // Arrange
            const email = "subscriber@example.test";
            const code = "12345678";

            // Act
            const first = hashSubscriptionConfirmationCode(email, code);
            const second = hashSubscriptionConfirmationCode(email, code);

            // Assert
            expect(first).toBe(second);
        });

        it("returns a different hash for a different code", () => {
            // Arrange
            const email = "subscriber@example.test";

            // Act
            const first = hashSubscriptionConfirmationCode(email, "12345678");
            const second = hashSubscriptionConfirmationCode(email, "87654321");

            // Assert
            expect(first).not.toBe(second);
        });

        it("returns a different hash for a different email", () => {
            // Arrange
            const code = "12345678";

            // Act
            const first = hashSubscriptionConfirmationCode(
                "a@example.test",
                code,
            );
            const second = hashSubscriptionConfirmationCode(
                "b@example.test",
                code,
            );

            // Assert
            expect(first).not.toBe(second);
        });
    });
});

describe("subscriptionConfirmationCodeMatches", () => {
    describe("success", () => {
        it("returns true for the same hash", () => {
            // Arrange
            const hash = hashSubscriptionConfirmationCode(
                "subscriber@example.test",
                "12345678",
            );

            // Act
            const result = subscriptionConfirmationCodeMatches(hash, hash);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for hashes of different lengths", () => {
            // Act
            const result = subscriptionConfirmationCodeMatches("abc", "abcd");

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for different hashes of the same length", () => {
            // Arrange
            const first = hashSubscriptionConfirmationCode(
                "subscriber@example.test",
                "12345678",
            );
            const second = hashSubscriptionConfirmationCode(
                "subscriber@example.test",
                "87654321",
            );

            // Act
            const result = subscriptionConfirmationCodeMatches(first, second);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("hashSubscriptionConfirmationCode secret", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    describe("success", () => {
        it("hashes with BETTER_AUTH_SECRET when no identifier hash secret is configured", () => {
            // Arrange
            const email = "subscriber@example.test";
            const code = "12345678";
            const authSecret = "better-auth-secret-for-test";
            vi.stubEnv("AUTH_IDENTIFIER_HASH_SECRET", undefined);
            vi.stubEnv("BETTER_AUTH_SECRET", authSecret);

            // Act
            const hash = hashSubscriptionConfirmationCode(email, code);

            // Assert
            expect(hash).toBe(
                createHmac("sha256", authSecret)
                    .update(`subscription-code:${email}:${code}`, "utf8")
                    .digest("hex"),
            );
        });
    });

    describe("failure", () => {
        it("throws when neither secret is configured", () => {
            // Arrange
            vi.stubEnv("AUTH_IDENTIFIER_HASH_SECRET", undefined);
            vi.stubEnv("BETTER_AUTH_SECRET", undefined);

            // Act
            const hash = () =>
                hashSubscriptionConfirmationCode(
                    "subscriber@example.test",
                    "12345678",
                );

            // Assert
            expect(hash).toThrow(
                "AUTH_IDENTIFIER_HASH_SECRET or BETTER_AUTH_SECRET must be configured",
            );
        });
    });
});
