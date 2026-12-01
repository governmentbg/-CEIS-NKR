import { describe, expect, it } from "vitest";

import { validationKeywords } from "../../../validation/validation-keywords";
import { municipalities } from "../../municipality";
import { nutsCodes } from "../../nuts-code";
import { settlements } from "../../settlement";
import { validateLocation } from "../../validate-location";

const basePath = ["location"] as const;
const settlement = settlements.all[0];
const municipality = municipalities.getById(settlement.municipalityId);
const validLocation = {
    basePath,
    districtId: municipality?.districtId,
    municipalityId: settlement.municipalityId,
    settlementId: settlement.id,
    nutsCode: nutsCodes.all[0].id,
};

describe("validateLocation", () => {
    describe("success", () => {
        it("returns no issues for a consistent known location", () => {
            // Act
            const issues = validateLocation(validLocation);

            // Assert
            expect(issues).toEqual([]);
        });

        it("returns no issues when every value is absent", () => {
            // Arrange
            const input = {
                basePath,
                districtId: null,
                municipalityId: undefined,
                settlementId: null,
                nutsCode: undefined,
            };

            // Act
            const issues = validateLocation(input);

            // Assert
            expect(issues).toEqual([]);
        });

        it("flags an unknown district and the municipality outside it", () => {
            // Arrange
            const districtId = "ZZZ";

            // Act
            const issues = validateLocation({ ...validLocation, districtId });

            // Assert
            expect(issues).toEqual([
                {
                    path: [...basePath, "districtId"],
                    messageKeyword: validationKeywords.invalid,
                },
                {
                    path: [...basePath, "municipalityId"],
                    messageKeyword: validationKeywords.invalid,
                },
            ]);
        });

        it("flags a municipality given without a district", () => {
            // Act
            const issues = validateLocation({
                ...validLocation,
                districtId: null,
            });

            // Assert
            expect(issues).toEqual([
                {
                    path: [...basePath, "municipalityId"],
                    messageKeyword: validationKeywords.invalid,
                },
            ]);
        });

        it("flags an unknown municipality and the settlement outside it", () => {
            // Arrange
            const municipalityId = "ZZZ99";

            // Act
            const issues = validateLocation({
                ...validLocation,
                municipalityId,
            });

            // Assert
            expect(issues).toEqual([
                {
                    path: [...basePath, "municipalityId"],
                    messageKeyword: validationKeywords.invalid,
                },
                {
                    path: [...basePath, "settlementId"],
                    messageKeyword: validationKeywords.invalid,
                },
            ]);
        });

        it("flags a settlement given without a municipality", () => {
            // Act
            const issues = validateLocation({
                ...validLocation,
                municipalityId: null,
            });

            // Assert
            expect(issues).toEqual([
                {
                    path: [...basePath, "settlementId"],
                    messageKeyword: validationKeywords.invalid,
                },
            ]);
        });

        it("flags an unknown settlement", () => {
            // Arrange
            const settlementId = "unknown";

            // Act
            const issues = validateLocation({ ...validLocation, settlementId });

            // Assert
            expect(issues).toEqual([
                {
                    path: [...basePath, "settlementId"],
                    messageKeyword: validationKeywords.invalid,
                },
            ]);
        });

        it("flags an unknown nuts code", () => {
            // Arrange
            const nutsCode = "XX999";

            // Act
            const issues = validateLocation({ ...validLocation, nutsCode });

            // Assert
            expect(issues).toEqual([
                {
                    path: [...basePath, "nutsCode"],
                    messageKeyword: validationKeywords.invalid,
                },
            ]);
        });
    });
});
