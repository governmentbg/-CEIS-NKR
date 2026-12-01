import { describe, expect, it } from "vitest";

import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import {
    batchStatusFilterValue,
    relatedConcessionFilterValue,
    thresholdFilterValue,
} from "../../components/public-procedure-register-filters";
import { toFilterFormState } from "../../components/public-procedures-filter-form-state";
import {
    ConcessionKind,
    PublicConcessionSubjectType,
    PublicProcedureBatchStatus,
    type PublicProcedureSortColumn,
    PublicProcedureStatus,
    PublicProcedureType,
} from "../../domain/public-procedure-register-query";

const appliedDayStart = new Date("2026-02-03T22:00:00.000Z");
const appliedDayEnd = new Date("2026-02-04T21:59:59.999Z");
const appliedCalendarDay = new Date("2026-02-04T00:00:00.000Z");

const pageQuery: ListQueryParams<PublicProcedureSortColumn> = {
    page: 1,
    pageSize: 20,
    order: "asc",
};

describe("toFilterFormState", () => {
    describe("success", () => {
        it("seeds an empty draft when the page applies no criterion", () => {
            // Arrange
            const criteria = {};

            // Act
            const draft = toFilterFormState(criteria, pageQuery);

            // Assert
            expect(draft).toEqual({
                publicationNumber: "",
                concessionName: "",
                concedentName: "",
                concessionKinds: [],
                procedureTypes: [],
                subjectTypes: [],
                statuses: [],
                threshold: "",
                batchStatus: "",
                openedFrom: null,
                openedTo: null,
                terminatedFrom: null,
                terminatedTo: null,
                finishedFrom: null,
                finishedTo: null,
                suspendedFrom: null,
                suspendedTo: null,
                resumedFrom: null,
                resumedTo: null,
                relatedConcession: "",
                sortBy: "",
                sortDirection: "asc",
            });
        });

        it("carries every applied criterion and the sort into the draft", () => {
            // Arrange
            const criteria = {
                publicationNumber: "121-353",
                concessionName: "Harbour",
                concedentName: "Riverside",
                concessionKinds: [ConcessionKind.Joint],
                procedureTypes: [PublicProcedureType.Open],
                subjectTypes: [PublicConcessionSubjectType.Construction],
                statuses: [PublicProcedureStatus.Open],
                isAboveEuropeanThreshold: true,
                batchStatus: PublicProcedureBatchStatus.Open,
                openedFrom: appliedDayStart,
                openedTo: appliedDayEnd,
                hasRelatedConcession: true,
            };
            const sortedQuery: ListQueryParams<PublicProcedureSortColumn> = {
                ...pageQuery,
                sortBy: "concessionName",
                order: "desc",
            };

            // Act
            const draft = toFilterFormState(criteria, sortedQuery);

            // Assert
            expect(draft).toMatchObject({
                publicationNumber: criteria.publicationNumber,
                concessionName: criteria.concessionName,
                concedentName: criteria.concedentName,
                concessionKinds: criteria.concessionKinds,
                procedureTypes: criteria.procedureTypes,
                subjectTypes: criteria.subjectTypes,
                statuses: criteria.statuses,
                threshold: thresholdFilterValue.above,
                batchStatus: batchStatusFilterValue.open,
                openedFrom: appliedCalendarDay,
                openedTo: appliedCalendarDay,
                relatedConcession: relatedConcessionFilterValue.with,
                sortBy: "concessionName",
                sortDirection: "desc",
            });
        });

        it("maps the tri-state criteria to their below, without and closed values", () => {
            // Arrange
            const criteria = {
                isAboveEuropeanThreshold: false,
                batchStatus: PublicProcedureBatchStatus.Closed,
                hasRelatedConcession: false,
            };

            // Act
            const draft = toFilterFormState(criteria, pageQuery);

            // Assert
            expect(draft.threshold).toBe(thresholdFilterValue.below);
            expect(draft.batchStatus).toBe(batchStatusFilterValue.closed);
            expect(draft.relatedConcession).toBe(
                relatedConcessionFilterValue.without,
            );
        });

        it("turns each applied day boundary back into the calendar day it stands for", () => {
            // Arrange
            const criteria = {
                openedFrom: appliedDayStart,
                terminatedFrom: appliedDayStart,
                terminatedTo: appliedDayEnd,
                finishedFrom: appliedDayStart,
                finishedTo: appliedDayEnd,
                suspendedFrom: appliedDayStart,
                suspendedTo: appliedDayEnd,
                resumedFrom: appliedDayStart,
                resumedTo: appliedDayEnd,
            };

            // Act
            const draft = toFilterFormState(criteria, pageQuery);

            // Assert
            expect(draft.openedFrom).toEqual(appliedCalendarDay);
            expect(draft.terminatedFrom).toEqual(appliedCalendarDay);
            expect(draft.terminatedTo).toEqual(appliedCalendarDay);
            expect(draft.finishedFrom).toEqual(appliedCalendarDay);
            expect(draft.finishedTo).toEqual(appliedCalendarDay);
            expect(draft.suspendedFrom).toEqual(appliedCalendarDay);
            expect(draft.suspendedTo).toEqual(appliedCalendarDay);
            expect(draft.resumedFrom).toEqual(appliedCalendarDay);
            expect(draft.resumedTo).toEqual(appliedCalendarDay);
        });
    });
});
