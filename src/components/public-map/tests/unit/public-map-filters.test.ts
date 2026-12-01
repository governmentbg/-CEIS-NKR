import { describe, expect, it } from "vitest";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import {
    filterPublicMapPins,
    parsePublicMapStatusFilter,
    parsePublicMapThresholdFilter,
    publicMapThresholdFilterValue,
    serializePublicMapStatusFilter,
    toPublicMapStatusOptions,
} from "../../public-map-filters";
import type { PublicMapPin } from "../../public-map-pin";

const identityTranslator = (key: Keyword) => key;

const statusKeywords = {
    OPEN: str.concessions.status.open,
    TERMINATED: str.concessions.status.terminated,
};

function buildPin(overrides: Partial<PublicMapPin> = {}): PublicMapPin {
    return {
        id: "pin-1",
        geoLat: 42,
        geoLng: 23,
        title: "Морски плаж Слънчев бряг",
        locationText: "Несебър, Несебър",
        publicationNumberLabel: "№ 1",
        batchTimelineLabel: null,
        status: "OPEN",
        statusLabel: "Открита",
        statusVariant: "success",
        isAboveEuropeanThreshold: null,
        thresholdLabel: null,
        detailsHref: "/concessions/pin-1",
        detailsLabel: "Детайли",
        ...overrides,
    };
}

describe("parsePublicMapStatusFilter", () => {
    describe("success", () => {
        it("returns no statuses for a missing parameter", () => {
            // Act
            const statuses = parsePublicMapStatusFilter(null);

            // Assert
            expect(statuses).toEqual([]);
        });

        it("splits a comma-separated list", () => {
            // Act
            const statuses = parsePublicMapStatusFilter("OPEN,TERMINATED");

            // Assert
            expect(statuses).toEqual(["OPEN", "TERMINATED"]);
        });

        it("deduplicates repeated statuses", () => {
            // Act
            const statuses = parsePublicMapStatusFilter("OPEN,OPEN");

            // Assert
            expect(statuses).toEqual(["OPEN"]);
        });

        it("drops empty segments left by a trailing comma", () => {
            // Act
            const statuses = parsePublicMapStatusFilter("OPEN,");

            // Assert
            expect(statuses).toEqual(["OPEN"]);
        });
    });
});

describe("serializePublicMapStatusFilter", () => {
    describe("success", () => {
        it("returns undefined for an empty selection", () => {
            // Act
            const serialized = serializePublicMapStatusFilter([]);

            // Assert
            expect(serialized).toBeUndefined();
        });

        it("joins the selected statuses with a comma", () => {
            // Arrange
            const statuses = ["OPEN", "TERMINATED"];

            // Act
            const serialized = serializePublicMapStatusFilter(statuses);

            // Assert
            expect(serialized).toBe("OPEN,TERMINATED");
        });
    });
});

describe("parsePublicMapThresholdFilter", () => {
    describe("success", () => {
        it("maps 'above' to the above value", () => {
            // Act
            const threshold = parsePublicMapThresholdFilter("above");

            // Assert
            expect(threshold).toBe(publicMapThresholdFilterValue.above);
        });

        it("maps 'below' to the below value", () => {
            // Act
            const threshold = parsePublicMapThresholdFilter("below");

            // Assert
            expect(threshold).toBe(publicMapThresholdFilterValue.below);
        });

        it("returns null for a missing value", () => {
            // Act
            const threshold = parsePublicMapThresholdFilter(null);

            // Assert
            expect(threshold).toBeNull();
        });

        it("returns null for an unknown value", () => {
            // Act
            const threshold = parsePublicMapThresholdFilter("maybe");

            // Assert
            expect(threshold).toBeNull();
        });
    });
});

describe("toPublicMapStatusOptions", () => {
    describe("success", () => {
        it("only offers statuses present among the given pins", () => {
            // Arrange
            const pins = [
                buildPin({ status: "OPEN" }),
                buildPin({ status: "OPEN" }),
            ];

            // Act
            const options = toPublicMapStatusOptions(
                pins,
                statusKeywords,
                identityTranslator,
            );

            // Assert
            expect(options).toEqual([
                { value: "OPEN", label: str.concessions.status.open },
            ]);
        });

        it("orders options by the keyword map's key order, not pin order", () => {
            // Arrange
            const pins = [
                buildPin({ status: "TERMINATED" }),
                buildPin({ status: "OPEN" }),
            ];

            // Act
            const options = toPublicMapStatusOptions(
                pins,
                statusKeywords,
                identityTranslator,
            );

            // Assert
            expect(options.map((option) => option.value)).toEqual([
                "OPEN",
                "TERMINATED",
            ]);
        });
    });
});

describe("filterPublicMapPins", () => {
    describe("success", () => {
        it("returns every pin when no filter is active", () => {
            // Arrange
            const pins = [buildPin({ id: "a" }), buildPin({ id: "b" })];

            // Act
            const result = filterPublicMapPins({
                pins,
                statuses: [],
                threshold: null,
                text: "",
            });

            // Assert
            expect(result).toEqual(pins);
        });

        it("keeps only pins matching a selected status", () => {
            // Arrange
            const open = buildPin({ id: "open", status: "OPEN" });
            const terminated = buildPin({
                id: "terminated",
                status: "TERMINATED",
            });

            // Act
            const result = filterPublicMapPins({
                pins: [open, terminated],
                statuses: ["OPEN"],
                threshold: null,
                text: "",
            });

            // Assert
            expect(result).toEqual([open]);
        });

        it("keeps only pins above the EU threshold", () => {
            // Arrange
            const above = buildPin({
                id: "above",
                isAboveEuropeanThreshold: true,
            });
            const below = buildPin({
                id: "below",
                isAboveEuropeanThreshold: false,
            });
            const notApplicable = buildPin({
                id: "not-applicable",
                isAboveEuropeanThreshold: null,
            });

            // Act
            const result = filterPublicMapPins({
                pins: [above, below, notApplicable],
                statuses: [],
                threshold: publicMapThresholdFilterValue.above,
                text: "",
            });

            // Assert
            expect(result).toEqual([above]);
        });

        it("keeps only pins below the EU threshold", () => {
            // Arrange
            const above = buildPin({
                id: "above",
                isAboveEuropeanThreshold: true,
            });
            const below = buildPin({
                id: "below",
                isAboveEuropeanThreshold: false,
            });
            const notApplicable = buildPin({
                id: "not-applicable",
                isAboveEuropeanThreshold: null,
            });

            // Act
            const result = filterPublicMapPins({
                pins: [above, below, notApplicable],
                statuses: [],
                threshold: publicMapThresholdFilterValue.below,
                text: "",
            });

            // Assert
            expect(result).toEqual([below]);
        });

        it("matches the title case-insensitively", () => {
            // Arrange
            const pin = buildPin({ title: "Морски плаж Слънчев бряг" });

            // Act
            const result = filterPublicMapPins({
                pins: [pin],
                statuses: [],
                threshold: null,
                text: "слънчев",
            });

            // Assert
            expect(result).toEqual([pin]);
        });

        it("excludes a pin whose title does not match the text filter", () => {
            // Arrange
            const pin = buildPin({ title: "Морски плаж Слънчев бряг" });

            // Act
            const result = filterPublicMapPins({
                pins: [pin],
                statuses: [],
                threshold: null,
                text: "планина",
            });

            // Assert
            expect(result).toEqual([]);
        });

        it("combines status, threshold, and text filters with AND logic", () => {
            // Arrange
            const match = buildPin({
                id: "match",
                status: "OPEN",
                isAboveEuropeanThreshold: true,
                title: "Пристанище Бургас",
            });
            const wrongStatus = buildPin({
                id: "wrong-status",
                status: "TERMINATED",
                isAboveEuropeanThreshold: true,
                title: "Пристанище Бургас",
            });
            const wrongThreshold = buildPin({
                id: "wrong-threshold",
                status: "OPEN",
                isAboveEuropeanThreshold: false,
                title: "Пристанище Бургас",
            });
            const wrongText = buildPin({
                id: "wrong-text",
                status: "OPEN",
                isAboveEuropeanThreshold: true,
                title: "Летище Варна",
            });

            // Act
            const result = filterPublicMapPins({
                pins: [match, wrongStatus, wrongThreshold, wrongText],
                statuses: ["OPEN"],
                threshold: publicMapThresholdFilterValue.above,
                text: "Бургас",
            });

            // Assert
            expect(result).toEqual([match]);
        });
    });
});
