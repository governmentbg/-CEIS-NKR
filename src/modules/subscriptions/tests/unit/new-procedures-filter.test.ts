import { describe, expect, it } from "vitest";

import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";
import {
    canonicalizeNewProceduresFilter,
    canonicalizeProcedureChangesFilter,
} from "../../domain/new-procedures-filter";

describe("canonicalizeNewProceduresFilter", () => {
    describe("success", () => {
        it("produces the same canonical filter regardless of input key order, array order, or duplicates", () => {
            // Arrange
            const first = canonicalizeNewProceduresFilter({
                concessionName: "Sunny Beach",
                concessionKinds: ["municipal", "state", "state"],
                procedureTypes: ["OPEN"],
            });
            const second = canonicalizeNewProceduresFilter({
                procedureTypes: ["OPEN"],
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
            };

            // Act
            const result = canonicalizeNewProceduresFilter(input);

            // Assert
            expect(result.concessionName).toBe("Sunny Beach");
            expect(result.concedentName).toBeNull();
        });

        it("returns null/empty defaults for every field when nothing is provided", () => {
            // Act
            const result = canonicalizeNewProceduresFilter({});

            // Assert
            expect(result).toEqual({
                concessionName: null,
                concedentName: null,
                concessionKinds: [],
                procedureTypes: [],
                subjectTypes: [],
                isAboveEuropeanThreshold: null,
            });
        });
    });
});

describe("canonicalizeProcedureChangesFilter", () => {
    describe("success", () => {
        it("trims the procedureId", () => {
            // Arrange
            const procedureId = "  11111111-1111-1111-1111-111111111111  ";

            // Act
            const result = canonicalizeProcedureChangesFilter(procedureId);

            // Assert
            expect(result).toEqual({
                procedureId: "11111111-1111-1111-1111-111111111111",
            });
        });
    });
});
