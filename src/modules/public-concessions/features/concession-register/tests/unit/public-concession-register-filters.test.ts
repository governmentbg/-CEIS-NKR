import { describe, expect, it } from "vitest";

import {
    districts,
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    isReversedDayRange,
    parsePublicConcessionFilters,
    publicConcessionFiltersToSearchParams,
    relatedProcedureFilterValue,
    thresholdFilterValue,
} from "../../components/public-concession-register-filters";
import {
    emptyPublicConcessionSearchDraft,
    findShortTextCriteria,
} from "../../components/public-concession-search-params";
import {
    ConcessionKind,
    PublicConcessionStatus as ConcessionStatus,
    PublicConcessionSubjectType as ConcessionSubjectType,
} from "../../domain/public-concession-register-query";

// Sofia is UTC+2 in February, so a Bulgarian calendar day runs from 22:00 the
// previous UTC day to 21:59:59.999 UTC on the day itself.
const februaryFourthStartUtc = "2026-02-03T22:00:00.000Z";
const februaryFourthEndUtc = "2026-02-04T21:59:59.999Z";

const knownDistrict = districts.all[0];
const knownMunicipality = municipalities.getByDistrictId(knownDistrict.id)[0];
const knownSettlement = settlements.getByMunicipalityId(
    knownMunicipality.id,
)[0];

describe("parsePublicConcessionFilters", () => {
    describe("success", () => {
        it("returns no criteria for an empty query", () => {
            // Act
            const criteria = parsePublicConcessionFilters({});

            // Assert
            expect(publicConcessionFiltersToSearchParams(criteria)).toEqual({});
        });

        it("drops a status that is not publicly visible", () => {
            // Arrange
            const status = `DRAFT,${ConcessionStatus.Open}`;

            // Act
            const criteria = parsePublicConcessionFilters({ status });

            // Assert
            expect(criteria.statuses).toEqual([ConcessionStatus.Open]);
        });

        it("deduplicates repeated statuses", () => {
            // Arrange
            const status = `${ConcessionStatus.Terminated},${ConcessionStatus.Terminated}`;

            // Act
            const criteria = parsePublicConcessionFilters({ status });

            // Assert
            expect(criteria.statuses).toEqual([ConcessionStatus.Terminated]);
        });

        it("keeps every subject the concession register recognises", () => {
            // Arrange
            const subject = `${ConcessionSubjectType.SeaBeach},${ConcessionSubjectType.UndergroundResources}`;

            // Act
            const criteria = parsePublicConcessionFilters({ subject });

            // Assert
            expect(criteria.subjectTypes).toEqual([
                ConcessionSubjectType.SeaBeach,
                ConcessionSubjectType.UndergroundResources,
            ]);
        });

        it("ignores an unknown concession kind", () => {
            // Arrange
            const kind = `${ConcessionKind.Joint},provincial`;

            // Act
            const criteria = parsePublicConcessionFilters({ kind });

            // Assert
            expect(criteria.concessionKinds).toEqual([ConcessionKind.Joint]);
        });

        it("drops a text term below the minimum length", () => {
            // Act
            const criteria = parsePublicConcessionFilters({
                name: "аб",
                concedent: "Община Мездра",
            });

            // Assert
            expect(criteria.concessionName).toBeUndefined();
            expect(criteria.concedentName).toBe("Община Мездра");
        });

        it("drops a nomenclature id that does not exist", () => {
            // Arrange
            const district = `${knownDistrict.id},NOT_A_DISTRICT`;

            // Act
            const criteria = parsePublicConcessionFilters({ district });

            // Assert
            expect(criteria.districtIds).toEqual([knownDistrict.id]);
        });

        it("keeps known municipality and settlement ids", () => {
            // Act
            const criteria = parsePublicConcessionFilters({
                municipality: knownMunicipality.id,
                settlement: knownSettlement.id,
            });

            // Assert
            expect(criteria.municipalityIds).toEqual([knownMunicipality.id]);
            expect(criteria.settlementIds).toEqual([knownSettlement.id]);
        });

        it("reads the tri-state threshold in both directions", () => {
            // Act
            const above = parsePublicConcessionFilters({ threshold: "above" });
            const below = parsePublicConcessionFilters({ threshold: "below" });
            const neither = parsePublicConcessionFilters({ threshold: "any" });

            // Assert
            expect(above.isAboveEuropeanThreshold).toBe(true);
            expect(below.isAboveEuropeanThreshold).toBe(false);
            expect(neither.isAboveEuropeanThreshold).toBeUndefined();
        });

        it("reads the tri-state related procedure in both directions", () => {
            // Act
            const withProcedure = parsePublicConcessionFilters({
                procedure: "with",
            });
            const withoutProcedure = parsePublicConcessionFilters({
                procedure: "without",
            });
            const neither = parsePublicConcessionFilters({ procedure: "any" });

            // Assert
            expect(withProcedure.hasRelatedProcedure).toBe(true);
            expect(withoutProcedure.hasRelatedProcedure).toBe(false);
            expect(neither.hasRelatedProcedure).toBeUndefined();
        });

        it("resolves a day to its bounds in the registry's time zone", () => {
            // Act
            const criteria = parsePublicConcessionFilters({
                openedFrom: "2026-02-04",
                openedTo: "2026-02-04",
            });

            // Assert
            expect(criteria.openedFrom?.toISOString()).toBe(
                februaryFourthStartUtc,
            );
            expect(criteria.openedTo?.toISOString()).toBe(februaryFourthEndUtc);
        });

        it("returns no date for a malformed day", () => {
            // Act
            const criteria = parsePublicConcessionFilters({
                openedFrom: "04.02.2026",
                terminatedTo: "not-a-date",
            });

            // Assert
            expect(criteria.openedFrom).toBeUndefined();
            expect(criteria.terminatedTo).toBeUndefined();
        });

        it("keeps a reversed period verbatim rather than swapping it", () => {
            // Act
            const criteria = parsePublicConcessionFilters({
                openedFrom: "2026-03-01",
                openedTo: "2026-02-04",
            });

            // Assert
            expect(criteria.openedFrom).toBeDefined();
            expect(criteria.openedTo).toBeDefined();
            expect(
                isReversedDayRange(criteria.openedFrom, criteria.openedTo),
            ).toBe(true);
        });

        it("parses every contract period independently", () => {
            // Act
            const criteria = parsePublicConcessionFilters({
                signedFrom: "2026-02-04",
                startsFrom: "2026-02-04",
                terminatedFrom: "2026-02-04",
            });

            // Assert
            expect(criteria.contractSignedFrom?.toISOString()).toBe(
                februaryFourthStartUtc,
            );
            expect(criteria.contractStartsFrom?.toISOString()).toBe(
                februaryFourthStartUtc,
            );
            expect(criteria.terminatedFrom?.toISOString()).toBe(
                februaryFourthStartUtc,
            );
        });
    });
});

describe("publicConcessionFiltersToSearchParams", () => {
    describe("success", () => {
        it("round-trips every criterion it was parsed from", () => {
            // Arrange
            const searchParams = {
                number: "216-404",
                name: "Концесия за добив",
                concedent: "Министерски съвет",
                concessionaire: "Концесионер ЕООД",
                kind: ConcessionKind.State,
                subject: ConcessionSubjectType.UndergroundResources,
                status: ConcessionStatus.Open,
                district: knownDistrict.id,
                municipality: knownMunicipality.id,
                settlement: knownSettlement.id,
                threshold: "above",
                procedure: "with",
                openedFrom: "2026-02-04",
                openedTo: "2026-03-01",
                signedFrom: "2026-02-04",
                signedTo: "2026-03-01",
                startsFrom: "2026-02-04",
                startsTo: "2026-03-01",
                terminatedFrom: "2026-02-04",
                terminatedTo: "2026-03-01",
            };

            // Act
            const criteria = parsePublicConcessionFilters(searchParams);

            // Assert
            expect(publicConcessionFiltersToSearchParams(criteria)).toEqual(
                searchParams,
            );
        });

        it("writes a below-threshold and a without-procedure criterion as their filter values", () => {
            // Arrange
            const criteria = {
                isAboveEuropeanThreshold: false,
                hasRelatedProcedure: false,
            } as never;

            // Act
            const params = publicConcessionFiltersToSearchParams(criteria);

            // Assert
            expect(params).toEqual({
                threshold: thresholdFilterValue.below,
                procedure: relatedProcedureFilterValue.without,
            });
        });

        it("omits a criterion the parser dropped", () => {
            // Arrange
            const searchParams = { name: "аб", status: "DRAFT" };

            // Act
            const criteria = parsePublicConcessionFilters(searchParams);

            // Assert
            expect(publicConcessionFiltersToSearchParams(criteria)).toEqual({});
        });
    });
});

describe("isReversedDayRange", () => {
    describe("success", () => {
        it("returns false when only one end is set", () => {
            // Arrange
            const day = new Date("2026-02-04T00:00:00.000Z");

            // Act & Assert
            expect(isReversedDayRange(day, undefined)).toBe(false);
            expect(isReversedDayRange(undefined, day)).toBe(false);
        });

        it("returns false for a period that starts and ends on the same day", () => {
            // Arrange
            const start = new Date(februaryFourthStartUtc);
            const end = new Date(februaryFourthEndUtc);

            // Act & Assert
            expect(isReversedDayRange(start, end)).toBe(false);
        });
    });
});

describe("findShortTextCriteria", () => {
    describe("success", () => {
        it("returns nothing for an empty draft", () => {
            // Act & Assert
            expect(
                findShortTextCriteria(emptyPublicConcessionSearchDraft),
            ).toEqual([]);
        });

        it("returns every text field below the minimum length", () => {
            // Arrange
            const draft = {
                ...emptyPublicConcessionSearchDraft,
                publicationNumber: "21",
                concessionaireName: "  x  ",
                concessionName: "Концесия",
            };

            // Act
            const short = findShortTextCriteria(draft);

            // Assert
            expect(short).toEqual(["publicationNumber", "concessionaireName"]);
        });

        it("agrees with the parser about which terms survive", () => {
            // Arrange
            const draft = {
                ...emptyPublicConcessionSearchDraft,
                concedentName: "аб",
            };

            // Act
            const short = findShortTextCriteria(draft);
            const criteria = parsePublicConcessionFilters({
                concedent: draft.concedentName,
            });

            // Assert
            expect(short).toEqual(["concedentName"]);
            expect(criteria.concedentName).toBeUndefined();
        });
    });
});
