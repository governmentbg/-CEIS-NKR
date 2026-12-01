import { describe, expect, it } from "vitest";
import {
    isReversedDayRange,
    parsePublicProcedureFilters,
    publicProcedureFiltersToSearchParams,
} from "../../components/public-procedure-register-filters";
import {
    emptyPublicProcedureSearchDraft,
    findShortTextCriteria,
} from "../../components/public-procedure-search-params";
import {
    ConcessionKind,
    PublicConcessionSubjectType as ConcessionSubjectType,
    PublicProcedureStatus as ProcedureStatus,
    PublicProcedureType as ProcedureType,
    PublicProcedureBatchStatus,
} from "../../domain/public-procedure-register-query";

// Sofia is UTC+2 in February, so a Bulgarian calendar day runs from 22:00 the
// previous UTC day to 21:59:59.999 UTC on the day itself.
const februaryFourthStartUtc = "2026-02-03T22:00:00.000Z";
const februaryFourthEndUtc = "2026-02-04T21:59:59.999Z";

describe("parsePublicProcedureFilters", () => {
    describe("success", () => {
        it("returns no criteria for an empty query", () => {
            // Act
            const criteria = parsePublicProcedureFilters({});

            // Assert
            expect(publicProcedureFiltersToSearchParams(criteria)).toEqual({});
        });

        it("drops a status that is not publicly visible", () => {
            // Arrange
            const status = `DRAFT,${ProcedureStatus.Open}`;

            // Act
            const criteria = parsePublicProcedureFilters({ status });

            // Assert
            expect(criteria.statuses).toEqual([ProcedureStatus.Open]);
        });

        it("deduplicates repeated statuses", () => {
            // Arrange
            const status = `${ProcedureStatus.Suspended},${ProcedureStatus.Suspended}`;

            // Act
            const criteria = parsePublicProcedureFilters({ status });

            // Assert
            expect(criteria.statuses).toEqual([ProcedureStatus.Suspended]);
        });

        it("ignores an unknown procedure type", () => {
            // Arrange
            const type = `NOT_A_TYPE,${ProcedureType.CompetitiveDialogue}`;

            // Act
            const criteria = parsePublicProcedureFilters({ type });

            // Assert
            expect(criteria.procedureTypes).toEqual([
                ProcedureType.CompetitiveDialogue,
            ]);
        });

        it("keeps a legacy concession subject type", () => {
            // Arrange
            const subject = ConcessionSubjectType.LegacyUseZk2018;

            // Act
            const criteria = parsePublicProcedureFilters({ subject });

            // Assert
            expect(criteria.subjectTypes).toEqual([
                ConcessionSubjectType.LegacyUseZk2018,
            ]);
        });

        it("ignores an unknown concession subject type", () => {
            // Arrange
            const subject = `NOT_A_SUBJECT,${ConcessionSubjectType.Services}`;

            // Act
            const criteria = parsePublicProcedureFilters({ subject });

            // Assert
            expect(criteria.subjectTypes).toEqual([
                ConcessionSubjectType.Services,
            ]);
        });

        it("ignores an unknown concession kind", () => {
            // Arrange
            const kind = `federal,${ConcessionKind.Joint}`;

            // Act
            const criteria = parsePublicProcedureFilters({ kind });

            // Assert
            expect(criteria.concessionKinds).toEqual([ConcessionKind.Joint]);
        });

        it("maps the registry file status criterion to its batch status", () => {
            // Arrange
            const openParams = { batch: "open" };
            const closedParams = { batch: "closed" };
            const unknownParams = { batch: "pending" };

            // Act
            const open = parsePublicProcedureFilters(openParams);
            const closed = parsePublicProcedureFilters(closedParams);
            const unknown = parsePublicProcedureFilters(unknownParams);

            // Assert
            expect(open.batchStatus).toBe(PublicProcedureBatchStatus.Open);
            expect(closed.batchStatus).toBe(PublicProcedureBatchStatus.Closed);
            expect(unknown.batchStatus).toBeUndefined();
        });

        it("maps the threshold criterion to a tri-state value", () => {
            // Act
            const above = parsePublicProcedureFilters({ threshold: "above" });
            const below = parsePublicProcedureFilters({ threshold: "below" });
            const unknown = parsePublicProcedureFilters({ threshold: "maybe" });

            // Assert
            expect(above.isAboveEuropeanThreshold).toBe(true);
            expect(below.isAboveEuropeanThreshold).toBe(false);
            expect(unknown.isAboveEuropeanThreshold).toBeUndefined();
        });

        it("drops a search term shorter than the minimum length", () => {
            // Arrange
            const name = "ab";

            // Act
            const criteria = parsePublicProcedureFilters({ name });

            // Assert
            expect(criteria.concessionName).toBeUndefined();
        });

        it("keeps a search term at the minimum length", () => {
            // Arrange
            const name = "abc";

            // Act
            const criteria = parsePublicProcedureFilters({ name });

            // Assert
            expect(criteria.concessionName).toBe(name);
        });

        it("interprets the from date as the start of that day in registry time", () => {
            // Act
            const criteria = parsePublicProcedureFilters({
                openedFrom: "2026-02-04",
            });

            // Assert
            expect(criteria.openedFrom?.toISOString()).toBe(
                februaryFourthStartUtc,
            );
        });

        it("interprets the to date as the end of that day in registry time", () => {
            // Act
            const criteria = parsePublicProcedureFilters({
                openedTo: "2026-02-04",
            });

            // Assert
            expect(criteria.openedTo?.toISOString()).toBe(februaryFourthEndUtc);
        });

        it("keeps a reversed date range as an empty span rather than swapping it", () => {
            // Act
            const criteria = parsePublicProcedureFilters({
                openedFrom: "2026-03-01",
                openedTo: "2026-02-04",
            });

            // Assert
            expect(criteria.openedFrom?.toISOString()).toBe(
                "2026-02-28T22:00:00.000Z",
            );
            expect(criteria.openedTo?.toISOString()).toBe(februaryFourthEndUtc);
            expect(
                isReversedDayRange(criteria.openedFrom, criteria.openedTo),
            ).toBe(true);
        });

        it("ignores a malformed date", () => {
            // Act
            const criteria = parsePublicProcedureFilters({
                openedFrom: "04.02.2026",
            });

            // Assert
            expect(criteria.openedFrom).toBeUndefined();
        });
    });
});

describe("isReversedDayRange", () => {
    describe("success", () => {
        it("returns true when the from date is after the to date", () => {
            // Arrange
            const from = new Date("2026-03-01T00:00:00.000Z");
            const to = new Date("2026-02-04T00:00:00.000Z");

            // Act
            const result = isReversedDayRange(from, to);

            // Assert
            expect(result).toBe(true);
        });

        it("returns false for an ordered range", () => {
            // Arrange
            const from = new Date("2026-02-04T00:00:00.000Z");
            const to = new Date("2026-03-01T00:00:00.000Z");

            // Act
            const result = isReversedDayRange(from, to);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false when only one end of the range is set", () => {
            // Arrange
            const from = new Date("2026-03-01T00:00:00.000Z");

            // Act
            const result = isReversedDayRange(from, undefined);

            // Assert
            expect(result).toBe(false);
        });
    });
});

describe("findShortTextCriteria", () => {
    describe("success", () => {
        it("returns no criterion for an untouched draft", () => {
            // Act
            const short = findShortTextCriteria(
                emptyPublicProcedureSearchDraft,
            );

            // Assert
            expect(short).toEqual([]);
        });

        it("reports a term below the minimum length", () => {
            // Arrange
            const draft = {
                ...emptyPublicProcedureSearchDraft,
                concedentName: "11",
            };

            // Act
            const short = findShortTextCriteria(draft);

            // Assert
            expect(short).toEqual(["concedentName"]);
        });

        it("reports a term that is only whitespace padded to the minimum", () => {
            // Arrange
            const draft = {
                ...emptyPublicProcedureSearchDraft,
                publicationNumber: "12 ",
            };

            // Act
            const short = findShortTextCriteria(draft);

            // Assert
            expect(short).toEqual(["publicationNumber"]);
        });

        it("reports every short term at once", () => {
            // Arrange
            const draft = {
                ...emptyPublicProcedureSearchDraft,
                publicationNumber: "1",
                concessionName: "ab",
                concedentName: "xy",
            };

            // Act
            const short = findShortTextCriteria(draft);

            // Assert
            expect(short).toEqual([
                "publicationNumber",
                "concessionName",
                "concedentName",
            ]);
        });

        it("accepts a term at the minimum length", () => {
            // Arrange
            const draft = {
                ...emptyPublicProcedureSearchDraft,
                concessionName: "abc",
            };

            // Act
            const short = findShortTextCriteria(draft);

            // Assert
            expect(short).toEqual([]);
        });

        it("agrees with the parser about which terms survive", () => {
            // Arrange
            const draft = {
                ...emptyPublicProcedureSearchDraft,
                concedentName: "ab",
            };

            // Act
            const short = findShortTextCriteria(draft);
            const criteria = parsePublicProcedureFilters({ concedent: "ab" });

            // Assert
            expect(short).toEqual(["concedentName"]);
            expect(criteria.concedentName).toBeUndefined();
        });
    });
});

describe("publicProcedureFiltersToSearchParams", () => {
    describe("success", () => {
        it("writes the registry file status, threshold and related-concession criteria back as their URL values", () => {
            // Arrange
            const openCriteria = {
                batchStatus: PublicProcedureBatchStatus.Open,
                isAboveEuropeanThreshold: false,
                hasRelatedConcession: false,
            };
            const closedCriteria = {
                batchStatus: PublicProcedureBatchStatus.Closed,
            };

            // Act
            const openParams =
                publicProcedureFiltersToSearchParams(openCriteria);
            const closedParams =
                publicProcedureFiltersToSearchParams(closedCriteria);

            // Assert
            expect(openParams).toEqual({
                batch: "open",
                threshold: "below",
                concession: "without",
            });
            expect(closedParams).toEqual({ batch: "closed" });
        });

        it("omits every parameter when no criterion is applied", () => {
            // Act
            const params = publicProcedureFiltersToSearchParams({});

            // Assert
            expect(params).toEqual({});
        });

        it("round-trips a fully populated criteria set", () => {
            // Arrange
            const searchParams = {
                number: "121-353",
                name: "Harbour",
                concedent: "Riverside",
                kind: ConcessionKind.Joint,
                type: ProcedureType.Open,
                subject: ConcessionSubjectType.Construction,
                threshold: "above",
                status: ProcedureStatus.Open,
                openedFrom: "2026-01-01",
                openedTo: "2026-02-04",
                terminatedFrom: "2026-03-01",
                terminatedTo: "2026-04-01",
                finishedFrom: "2026-05-01",
                finishedTo: "2026-06-01",
                suspendedFrom: "2026-07-01",
                suspendedTo: "2026-08-01",
                resumedFrom: "2026-09-01",
                resumedTo: "2026-10-01",
                concession: "with",
            };
            const criteria = parsePublicProcedureFilters(searchParams);

            // Act
            const params = publicProcedureFiltersToSearchParams(criteria);

            // Assert
            expect(params).toEqual(searchParams);
            expect(parsePublicProcedureFilters(params)).toEqual(criteria);
        });

        it("carries the absent related-concession criterion as no preference", () => {
            // Act
            const withConcession = parsePublicProcedureFilters({
                concession: "with",
            });
            const withoutConcession = parsePublicProcedureFilters({
                concession: "without",
            });
            const unset = parsePublicProcedureFilters({});
            const unrecognized = parsePublicProcedureFilters({
                concession: "maybe",
            });

            // Assert
            expect(withConcession.hasRelatedConcession).toBe(true);
            expect(withoutConcession.hasRelatedConcession).toBe(false);
            expect(unset.hasRelatedConcession).toBeUndefined();
            expect(unrecognized.hasRelatedConcession).toBeUndefined();
        });
    });
});
