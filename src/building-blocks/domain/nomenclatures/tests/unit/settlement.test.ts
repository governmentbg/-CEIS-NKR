import { describe, expect, it } from "vitest";

import { municipalities } from "../../municipality";
import { settlements } from "../../settlement";

const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("settlements", () => {
    describe("success", () => {
        it("contains the full set with a unique uuid for every settlement", () => {
            // Act
            const ids = new Set(
                settlements.all.map((settlement) => settlement.id),
            );

            // Assert
            expect(settlements.all).toHaveLength(5256);
            expect(ids.size).toBe(settlements.all.length);
            for (const settlement of settlements.all) {
                expect(settlement.id).toMatch(uuidPattern);
            }
        });

        it("references a known municipality from every settlement", () => {
            // Assert
            for (const settlement of settlements.all) {
                expect(municipalities.has(settlement.municipalityId)).toBe(
                    true,
                );
            }
        });

        it("returns the settlement matching a known id", () => {
            // Arrange
            const expected = settlements.all[0];

            // Act
            const settlement = settlements.getById(expected.id);

            // Assert
            expect(settlement).toBe(expected);
        });

        it("returns undefined for an unknown id", () => {
            // Assert
            expect(settlements.getById("unknown")).toBeUndefined();
        });

        it("recognizes a known id and rejects an unknown one", () => {
            // Assert
            expect(settlements.has(settlements.all[0].id)).toBe(true);
            expect(settlements.has("unknown")).toBe(false);
        });

        it("returns only settlements belonging to the municipality", () => {
            // Arrange
            const municipalityId = settlements.all[0].municipalityId;

            // Act
            const result = settlements.getByMunicipalityId(municipalityId);

            // Assert
            expect(result.length).toBeGreaterThan(0);
            expect(
                result.every(
                    (settlement) =>
                        settlement.municipalityId === municipalityId,
                ),
            ).toBe(true);
        });

        it("returns an empty list for an unknown municipality", () => {
            // Assert
            expect(settlements.getByMunicipalityId("ZZZ99")).toHaveLength(0);
        });

        it("confirms a settlement belongs to its municipality and not another", () => {
            // Arrange
            const settlement = settlements.all[0];

            // Assert
            expect(
                settlements.isInMunicipality(
                    settlement.id,
                    settlement.municipalityId,
                ),
            ).toBe(true);
            expect(settlements.isInMunicipality(settlement.id, "ZZZ99")).toBe(
                false,
            );
            expect(settlements.isInMunicipality("unknown", "BGS01")).toBe(
                false,
            );
        });
    });
});
