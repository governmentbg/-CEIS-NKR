import { describe, expect, it } from "vitest";

import { countries } from "../../country";

describe("countries", () => {
    describe("success", () => {
        it("contains the full ISO country set with non-empty names", () => {
            // Assert
            expect(countries.all).toHaveLength(246);
            for (const country of countries.all) {
                expect(country.id).toMatch(/^[A-Z]{3}$/);
                expect(country.name).not.toBe("");
                expect(country.nameEn).not.toBe("");
            }
        });

        it("has a unique id for every country", () => {
            // Act
            const ids = new Set(countries.all.map((country) => country.id));

            // Assert
            expect(ids.size).toBe(countries.all.length);
        });

        it("spells every Bulgarian name in Cyrillic", () => {
            // Assert: the vendored source list mixes Latin homoglyphs into
            // Cyrillic names ("Typция"), which would break search by typing.
            for (const country of countries.all) {
                expect(country.name).not.toMatch(/[A-Za-z]/);
            }
        });

        it("returns the country matching a known id", () => {
            // Act
            const country = countries.getById("BGR");

            // Assert
            expect(country).toMatchObject({
                id: "BGR",
                name: "България",
                nameEn: "Bulgaria",
            });
        });

        it("returns undefined for an unknown id", () => {
            // Assert
            expect(countries.getById("ZZZ")).toBeUndefined();
        });

        it("recognizes a known id and rejects an unknown one", () => {
            // Assert
            expect(countries.has("BGR")).toBe(true);
            expect(countries.has("ZZZ")).toBe(false);
        });
    });
});
