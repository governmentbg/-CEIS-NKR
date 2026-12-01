import { describe, expect, it } from "vitest";

import { districts } from "../../district";

describe("districts", () => {
    describe("success", () => {
        it("contains the full set of districts with non-empty names", () => {
            // Assert
            expect(districts.all).toHaveLength(28);
            for (const district of districts.all) {
                expect(district.id).not.toBe("");
                expect(district.name).not.toBe("");
                expect(district.nameEn).not.toBe("");
            }
        });

        it("has a unique id for every district", () => {
            // Act
            const ids = new Set(districts.all.map((district) => district.id));

            // Assert
            expect(ids.size).toBe(districts.all.length);
        });

        it("returns the district matching a known id", () => {
            // Act
            const district = districts.getById("BGS");

            // Assert
            expect(district).toMatchObject({ id: "BGS", nameEn: "Burgas" });
        });

        it("returns undefined for an unknown id", () => {
            // Assert
            expect(districts.getById("ZZZ")).toBeUndefined();
        });

        it("recognizes a known id and rejects an unknown one", () => {
            // Assert
            expect(districts.has("BGS")).toBe(true);
            expect(districts.has("ZZZ")).toBe(false);
        });
    });
});
