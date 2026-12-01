import { describe, expect, it } from "vitest";

import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";
import {
    canonicalizeConcessionChangesFilter,
    canonicalizeNewConcessionsFilter,
} from "../../domain/new-concessions-filter";

describe("canonicalizeNewConcessionsFilter", () => {
    describe("success", () => {
        it("produces the same canonical filter regardless of input key order, array order, or duplicates", () => {
            // Arrange
            const first = canonicalizeNewConcessionsFilter({
                concessionName: "Sunny Beach",
                concessionKinds: ["municipal", "state", "state"],
                subjectTypes: ["CONSTRUCTION"],
            });
            const second = canonicalizeNewConcessionsFilter({
                subjectTypes: ["CONSTRUCTION"],
                concessionKinds: ["state", "municipal"],
                concessionName: "Sunny Beach",
            });

            // Act
            const firstKey = toCanonicalFilterKey(first);
            const secondKey = toCanonicalFilterKey(second);

            // Assert
            expect(first).toEqual(second);
            expect(firstKey).toBe(secondKey);
        });

        it("trims text fields and treats a blank string as null", () => {
            // Arrange
            const input = {
                concessionName: "  Sunny Beach  ",
                concedentName: "   ",
                concessionaireName: "",
            };

            // Act
            const result = canonicalizeNewConcessionsFilter(input);

            // Assert
            expect(result.concessionName).toBe("Sunny Beach");
            expect(result.concedentName).toBeNull();
            expect(result.concessionaireName).toBeNull();
        });

        it("returns null/empty defaults for every field when nothing is provided", () => {
            // Act
            const result = canonicalizeNewConcessionsFilter({});

            // Assert
            expect(result).toEqual({
                concessionName: null,
                concedentName: null,
                concessionaireName: null,
                concessionKinds: [],
                subjectTypes: [],
                districtIds: [],
                municipalityIds: [],
                settlementIds: [],
                isAboveEuropeanThreshold: null,
                hasRelatedProcedure: null,
            });
        });
    });
});

describe("canonicalizeConcessionChangesFilter", () => {
    describe("success", () => {
        it("trims the concessionId", () => {
            // Arrange
            const concessionId = "  11111111-1111-1111-1111-111111111111  ";

            // Act
            const result = canonicalizeConcessionChangesFilter(concessionId);

            // Assert
            expect(result).toEqual({
                concessionId: "11111111-1111-1111-1111-111111111111",
            });
        });
    });
});
