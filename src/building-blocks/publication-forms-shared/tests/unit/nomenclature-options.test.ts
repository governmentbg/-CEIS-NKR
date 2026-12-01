import { describe, expect, it } from "vitest";

import {
    countries,
    cpvCodes,
    districts,
    municipalities,
    nutsCodes,
    settlements,
} from "../../../domain/nomenclatures";
import { resolveNomenclatureOptions } from "../../domain/publication-form-nomenclature-options";

const cascadeFromNodeId = "concessionObject.locations.municipality";

describe("resolveNomenclatureOptions", () => {
    describe("success", () => {
        it("returns every CPV code labelled per locale with the code ahead of its name", () => {
            // Arrange
            const first = cpvCodes.all[0];

            // Act
            const options = resolveNomenclatureOptions({ source: "cpv" });

            // Assert
            expect(options).toHaveLength(cpvCodes.all.length);
            expect(options[0]).toEqual({
                value: first?.id,
                label: {
                    bg: `${first?.id} — ${first?.name}`,
                    en: `${first?.id} — ${first?.nameEn}`,
                },
            });
        });

        it("returns every country labelled per locale", () => {
            // Arrange
            const bulgaria = countries.getById("BGR");

            // Act
            const options = resolveNomenclatureOptions({ source: "country" });

            // Assert
            expect(options).toHaveLength(countries.all.length);
            expect(options).toContainEqual({
                value: bulgaria?.id,
                label: { bg: bulgaria?.name, en: bulgaria?.nameEn },
            });
        });

        it("returns every NUTS code with the code ahead of its name", () => {
            // Act
            const options = resolveNomenclatureOptions({ source: "nuts" });

            // Assert
            expect(options).toHaveLength(nutsCodes.all.length);
            expect(options).toContainEqual({
                value: "BG341",
                label: { bg: "BG341 — Бургас", en: "BG341 — Burgas" },
            });
        });

        it("returns only the lowest-level NUTS codes when restricted to leaves", () => {
            // Arrange
            const level3Count = nutsCodes.all.filter((nutsCode) =>
                nutsCodes.isLevel3(nutsCode.id),
            ).length;

            // Act
            const options = resolveNomenclatureOptions({
                source: "nuts",
                leavesOnly: true,
            });

            // Assert
            expect(options).toHaveLength(level3Count);
            for (const option of options) {
                expect(nutsCodes.isLevel3(option.value)).toBe(true);
            }
        });

        it("returns only the CPV codes without subdivisions when restricted to leaves", () => {
            // Arrange
            const divisionId = "33000000";
            const leafId = "33141114";

            // Act
            const options = resolveNomenclatureOptions({
                source: "cpv",
                leavesOnly: true,
            });
            const values = new Set(options.map((option) => option.value));

            // Assert
            expect(values.has(leafId)).toBe(true);
            expect(values.has(divisionId)).toBe(false);
            expect(options.length).toBeLessThan(cpvCodes.all.length);
            for (const option of options) {
                expect(cpvCodes.hasChildren(option.value)).toBe(false);
            }
        });

        it("returns every district", () => {
            // Act
            const options = resolveNomenclatureOptions({ source: "district" });

            // Assert
            expect(options).toHaveLength(districts.all.length);
        });

        it("returns every municipality when no cascade source is declared", () => {
            // Act
            const options = resolveNomenclatureOptions({
                source: "municipality",
            });

            // Assert
            expect(options).toHaveLength(municipalities.all.length);
        });

        it("returns every settlement when no cascade source is declared", () => {
            // Act
            const options = resolveNomenclatureOptions({
                source: "settlement",
            });

            // Assert
            expect(options).toHaveLength(settlements.all.length);
        });

        it("narrows settlements to the answered municipality", () => {
            // Arrange
            const municipalityId = settlements.all[0]?.municipalityId ?? "";
            const expected = settlements.getByMunicipalityId(municipalityId);

            // Act
            const options = resolveNomenclatureOptions(
                { source: "settlement", cascadeFromNodeId },
                municipalityId,
            );

            // Assert
            expect(options).toHaveLength(expected.length);
            expect(options.length).toBeLessThan(settlements.all.length);
            expect(
                options.every((option) =>
                    settlements.isInMunicipality(option.value, municipalityId),
                ),
            ).toBe(true);
        });

        it("returns every settlement when the cascade source is unanswered", () => {
            // Act
            const options = resolveNomenclatureOptions(
                { source: "settlement", cascadeFromNodeId },
                "",
            );

            // Assert
            expect(options).toHaveLength(settlements.all.length);
        });

        it("returns no settlement for a cascade source naming an unknown municipality", () => {
            // Arrange
            const unknownMunicipalityId = "not-a-municipality";

            // Act
            const options = resolveNomenclatureOptions(
                { source: "settlement", cascadeFromNodeId },
                unknownMunicipalityId,
            );

            // Assert
            expect(options).toEqual([]);
        });

        it("narrows municipalities to the answered district", () => {
            // Arrange
            const districtId = municipalities.all[0]?.districtId ?? "";
            const expected = municipalities.getByDistrictId(districtId);

            // Act
            const options = resolveNomenclatureOptions(
                {
                    source: "municipality",
                    cascadeFromNodeId: "grantor.address.district",
                },
                districtId,
            );

            // Assert
            expect(options).toHaveLength(expected.length);
            expect(options.length).toBeLessThan(municipalities.all.length);
        });
    });
});
