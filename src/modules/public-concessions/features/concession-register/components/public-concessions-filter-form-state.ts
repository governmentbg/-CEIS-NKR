import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import type {
    PublicConcessionFilterCriteria,
    PublicConcessionSortColumn,
} from "../domain/public-concession-register-query";
import {
    relatedProcedureFilterValue,
    thresholdFilterValue,
} from "./public-concession-register-filters";
import type { PublicConcessionSearchDraft } from "./public-concession-search-params";

/**
 * An applied criterion is a registry-zone day boundary — "2026-02-04" arrives as
 * that day's Sofia midnight. The pickers hold calendar dates, so the boundary is
 * turned back into the day it stands for; reopening the dialog and submitting it
 * unchanged then keeps the same filter in any browser zone.
 */
function toCalendarDay(value: Date | undefined): Date | null {
    return value ? toCalendarDate(value) : null;
}

function toThresholdValue(
    isAboveEuropeanThreshold: boolean | undefined,
): string {
    if (isAboveEuropeanThreshold === undefined) {
        return "";
    }

    return isAboveEuropeanThreshold
        ? thresholdFilterValue.above
        : thresholdFilterValue.below;
}

function toRelatedProcedureValue(
    hasRelatedProcedure: boolean | undefined,
): string {
    if (hasRelatedProcedure === undefined) {
        return "";
    }

    return hasRelatedProcedure
        ? relatedProcedureFilterValue.with
        : relatedProcedureFilterValue.without;
}

/** Seeds the search dialog with the criteria the current page already applied. */
export function toFilterFormState(
    criteria: PublicConcessionFilterCriteria,
    query: ListQueryParams<PublicConcessionSortColumn>,
): PublicConcessionSearchDraft {
    return {
        publicationNumber: criteria.publicationNumber ?? "",
        concessionName: criteria.concessionName ?? "",
        concedentName: criteria.concedentName ?? "",
        concessionaireName: criteria.concessionaireName ?? "",
        concessionKinds: criteria.concessionKinds ?? [],
        subjectTypes: criteria.subjectTypes ?? [],
        statuses: criteria.statuses ?? [],
        districtIds: criteria.districtIds ?? [],
        municipalityIds: criteria.municipalityIds ?? [],
        settlementIds: criteria.settlementIds ?? [],
        threshold: toThresholdValue(criteria.isAboveEuropeanThreshold),
        relatedProcedure: toRelatedProcedureValue(criteria.hasRelatedProcedure),
        openedFrom: toCalendarDay(criteria.openedFrom),
        openedTo: toCalendarDay(criteria.openedTo),
        contractSignedFrom: toCalendarDay(criteria.contractSignedFrom),
        contractSignedTo: toCalendarDay(criteria.contractSignedTo),
        contractStartsFrom: toCalendarDay(criteria.contractStartsFrom),
        contractStartsTo: toCalendarDay(criteria.contractStartsTo),
        terminatedFrom: toCalendarDay(criteria.terminatedFrom),
        terminatedTo: toCalendarDay(criteria.terminatedTo),
        sortBy: query.sortBy ?? "",
        sortDirection: query.order,
    };
}
