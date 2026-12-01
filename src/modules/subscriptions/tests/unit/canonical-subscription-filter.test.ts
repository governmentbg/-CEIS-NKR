import { describe, expect, it } from "vitest";

import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";

describe("toCanonicalFilterKey", () => {
    describe("success", () => {
        it("produces the same key for two equal filters", () => {
            // Arrange
            const first = { concessionId: "1", type: "state" };
            const second = { concessionId: "1", type: "state" };

            // Act
            const firstKey = toCanonicalFilterKey(first);
            const secondKey = toCanonicalFilterKey(second);

            // Assert
            expect(firstKey).toBe(secondKey);
        });

        it("produces different keys for different filters", () => {
            // Arrange
            const stateFilter = { concessionKinds: ["state"] };
            const municipalFilter = { concessionKinds: ["municipal"] };

            // Act
            const stateKey = toCanonicalFilterKey(stateFilter);
            const municipalKey = toCanonicalFilterKey(municipalFilter);

            // Assert
            expect(stateKey).not.toBe(municipalKey);
        });
    });
});
