import { describe, expect, it } from "vitest";

import {
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { objectLocationText } from "../../components/public-concession-object-location";

const settlement = settlements.all[0];
const municipality = settlement
    ? municipalities.getById(settlement.municipalityId)
    : undefined;
const unknownSettlementId = "00000000-0000-7000-8000-000000000001";
const unknownMunicipalityId = "00000000-0000-7000-8000-000000000002";

describe("objectLocationText", () => {
    describe("success", () => {
        it("returns null when the concession has no places of performance", () => {
            // Act
            const text = objectLocationText([], "bg");

            // Assert
            expect(text).toBeNull();
        });

        it("names a known settlement and municipality in the Bulgarian locale", () => {
            // Arrange
            const places = [
                {
                    settlement: settlement?.id ?? unknownSettlementId,
                    municipality:
                        settlement?.municipalityId ?? unknownMunicipalityId,
                },
            ];

            // Act
            const text = objectLocationText(places, "bg");

            // Assert
            expect(text).toBe(`${settlement?.name}, ${municipality?.name}`);
        });

        it("names a known settlement and municipality in the English locale", () => {
            // Arrange
            const places = [
                {
                    settlement: settlement?.id ?? unknownSettlementId,
                    municipality:
                        settlement?.municipalityId ?? unknownMunicipalityId,
                },
            ];

            // Act
            const text = objectLocationText(places, "en");

            // Assert
            expect(text).toBe(`${settlement?.nameEn}, ${municipality?.nameEn}`);
        });

        it("falls back to the stored ids of unknown places and separates places with a semicolon", () => {
            // Arrange
            const places = [
                {
                    settlement: unknownSettlementId,
                    municipality: unknownMunicipalityId,
                },
                {
                    settlement: unknownMunicipalityId,
                    municipality: unknownSettlementId,
                },
            ];

            // Act
            const text = objectLocationText(places, "en");

            // Assert
            expect(text).toBe(
                `${unknownSettlementId}, ${unknownMunicipalityId}; ${unknownMunicipalityId}, ${unknownSettlementId}`,
            );
        });
    });
});
