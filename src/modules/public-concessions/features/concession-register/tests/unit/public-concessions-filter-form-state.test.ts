import { describe, expect, it } from "vitest";

import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import {
    relatedProcedureFilterValue,
    thresholdFilterValue,
} from "../../components/public-concession-register-filters";
import { toFilterFormState } from "../../components/public-concessions-filter-form-state";

const emptyQuery = { order: "asc" } as never;

describe("toFilterFormState", () => {
    describe("success", () => {
        it("seeds the dialog with empty defaults when no criterion is applied", () => {
            // Arrange
            const criteria = {} as never;

            // Act
            const draft = toFilterFormState(criteria, emptyQuery);

            // Assert
            expect(draft).toEqual({
                publicationNumber: "",
                concessionName: "",
                concedentName: "",
                concessionaireName: "",
                concessionKinds: [],
                subjectTypes: [],
                statuses: [],
                districtIds: [],
                municipalityIds: [],
                settlementIds: [],
                threshold: "",
                relatedProcedure: "",
                openedFrom: null,
                openedTo: null,
                contractSignedFrom: null,
                contractSignedTo: null,
                contractStartsFrom: null,
                contractStartsTo: null,
                terminatedFrom: null,
                terminatedTo: null,
                sortBy: "",
                sortDirection: "asc",
            });
        });

        it("carries an applied threshold, related procedure and registry-zone dates into the dialog", () => {
            // Arrange
            const openedFrom = new Date("2026-02-03T22:00:00.000Z");
            const criteria = {
                publicationNumber: "2026/0001",
                concessionName: "Плажове",
                concedentName: "Община",
                concessionaireName: "Фирма",
                concessionKinds: ["kind"],
                subjectTypes: ["subject"],
                statuses: ["status"],
                districtIds: ["district"],
                municipalityIds: ["municipality"],
                settlementIds: ["settlement"],
                isAboveEuropeanThreshold: true,
                hasRelatedProcedure: true,
                openedFrom,
            } as never;
            const query = { order: "desc", sortBy: "publicationDate" } as never;

            // Act
            const draft = toFilterFormState(criteria, query);

            // Assert
            expect(draft.publicationNumber).toBe("2026/0001");
            expect(draft.concessionKinds).toEqual(["kind"]);
            expect(draft.threshold).toBe(thresholdFilterValue.above);
            expect(draft.relatedProcedure).toBe(
                relatedProcedureFilterValue.with,
            );
            expect(draft.openedFrom).toEqual(toCalendarDate(openedFrom));
            expect(draft.sortBy).toBe("publicationDate");
            expect(draft.sortDirection).toBe("desc");
        });

        it("maps a below-threshold and a without-procedure criterion to their filter values", () => {
            // Arrange
            const criteria = {
                isAboveEuropeanThreshold: false,
                hasRelatedProcedure: false,
            } as never;

            // Act
            const draft = toFilterFormState(criteria, emptyQuery);

            // Assert
            expect(draft.threshold).toBe(thresholdFilterValue.below);
            expect(draft.relatedProcedure).toBe(
                relatedProcedureFilterValue.without,
            );
        });
    });
});
