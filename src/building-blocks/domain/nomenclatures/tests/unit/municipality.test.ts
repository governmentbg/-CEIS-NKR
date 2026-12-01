import { describe, expect, it } from "vitest";

import { districts } from "../../district";
import { municipalities } from "../../municipality";

describe("municipalities", () => {
    describe("success", () => {
        it("contains the full set with a unique id for every municipality", () => {
            // Act
            const ids = new Set(
                municipalities.all.map((municipality) => municipality.id),
            );

            // Assert
            expect(municipalities.all).toHaveLength(265);
            expect(ids.size).toBe(municipalities.all.length);
        });

        it("references a known district from every municipality", () => {
            // Assert
            for (const municipality of municipalities.all) {
                expect(districts.has(municipality.districtId)).toBe(true);
            }
        });

        it("returns the municipality matching a known id", () => {
            // Act
            const municipality = municipalities.getById("BGS01");

            // Assert
            expect(municipality).toMatchObject({
                id: "BGS01",
                districtId: "BGS",
            });
        });

        it("returns undefined for an unknown id", () => {
            // Assert
            expect(municipalities.getById("ZZZ99")).toBeUndefined();
        });

        it("recognizes a known id and rejects an unknown one", () => {
            // Assert
            expect(municipalities.has("BGS01")).toBe(true);
            expect(municipalities.has("ZZZ99")).toBe(false);
        });

        it("returns only municipalities belonging to the district", () => {
            // Act
            const result = municipalities.getByDistrictId("BGS");

            // Assert
            expect(result.length).toBeGreaterThan(0);
            expect(
                result.every(
                    (municipality) => municipality.districtId === "BGS",
                ),
            ).toBe(true);
        });

        it("returns an empty list for an unknown district", () => {
            // Assert
            expect(municipalities.getByDistrictId("ZZZ")).toHaveLength(0);
        });

        it("confirms a municipality belongs to its district and not another", () => {
            // Assert
            expect(municipalities.isInDistrict("BGS01", "BGS")).toBe(true);
            expect(municipalities.isInDistrict("BGS01", "BLG")).toBe(false);
            expect(municipalities.isInDistrict("ZZZ99", "BGS")).toBe(false);
        });
    });
});
