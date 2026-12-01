import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getUniqueIdentificationNumberHash } from "../../unique-identification-number";

const identificationNumber = "8001011234";
const primarySecret = "primary-secret";
const fallbackSecret = "fallback-secret";
const primaryHash =
    "c28e03e1bb24505bd777dc31eccbdab9036873145dd6837e0c773280b8d83e6b";
const fallbackHash =
    "63a9ecbfbd86df4985e0366b2a9a7552a8328bdecfd8f1e6272db14f056f9467";

beforeEach(() => {
    vi.stubEnv("AUTH_IDENTIFIER_HASH_SECRET", undefined);
    vi.stubEnv("BETTER_AUTH_SECRET", undefined);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getUniqueIdentificationNumberHash", () => {
    describe("success", () => {
        it("hashes the identification number with the identifier hash secret", () => {
            // Arrange
            vi.stubEnv("AUTH_IDENTIFIER_HASH_SECRET", primarySecret);
            vi.stubEnv("BETTER_AUTH_SECRET", fallbackSecret);

            // Act
            const result =
                getUniqueIdentificationNumberHash(identificationNumber);

            // Assert
            expect(result).toBe(primaryHash);
        });

        it("falls back to the better-auth secret when no identifier hash secret is configured", () => {
            // Arrange
            vi.stubEnv("BETTER_AUTH_SECRET", fallbackSecret);

            // Act
            const result =
                getUniqueIdentificationNumberHash(identificationNumber);

            // Assert
            expect(result).toBe(fallbackHash);
        });
    });

    describe("failure", () => {
        it("throws when neither secret is configured", () => {
            // Arrange
            const value = identificationNumber;

            // Act
            const act = () => getUniqueIdentificationNumberHash(value);

            // Assert
            expect(act).toThrow(
                "AUTH_IDENTIFIER_HASH_SECRET or BETTER_AUTH_SECRET must be configured before hashing identifiers.",
            );
        });
    });
});
