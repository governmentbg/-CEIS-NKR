import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import {
    PublicProcedureBatchStatus,
    type PublicProcedureFilterCriteria,
    type PublicProcedureSortColumn,
} from "../domain/public-procedure-register-query";
import {
    batchStatusFilterValue,
    relatedConcessionFilterValue,
    thresholdFilterValue,
} from "./public-procedure-register-filters";
import type { PublicProcedureSearchDraft } from "./public-procedure-search-params";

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

function toRelatedConcessionValue(
    hasRelatedConcession: boolean | undefined,
): string {
    if (hasRelatedConcession === undefined) {
        return "";
    }

    return hasRelatedConcession
        ? relatedConcessionFilterValue.with
        : relatedConcessionFilterValue.without;
}

function toBatchStatusValue(
    batchStatus: PublicProcedureBatchStatus | undefined,
): string {
    switch (batchStatus) {
        case PublicProcedureBatchStatus.Open:
            return batchStatusFilterValue.open;
        case PublicProcedureBatchStatus.Closed:
            return batchStatusFilterValue.closed;
        default:
            return "";
    }
}

/** Seeds the search dialog with the criteria the current page already applied. */
export function toFilterFormState(
    criteria: PublicProcedureFilterCriteria,
    query: ListQueryParams<PublicProcedureSortColumn>,
): PublicProcedureSearchDraft {
    return {
        publicationNumber: criteria.publicationNumber ?? "",
        concessionName: criteria.concessionName ?? "",
        concedentName: criteria.concedentName ?? "",
        concessionKinds: criteria.concessionKinds ?? [],
        procedureTypes: criteria.procedureTypes ?? [],
        subjectTypes: criteria.subjectTypes ?? [],
        statuses: criteria.statuses ?? [],
        threshold: toThresholdValue(criteria.isAboveEuropeanThreshold),
        batchStatus: toBatchStatusValue(criteria.batchStatus),
        openedFrom: toCalendarDay(criteria.openedFrom),
        openedTo: toCalendarDay(criteria.openedTo),
        terminatedFrom: toCalendarDay(criteria.terminatedFrom),
        terminatedTo: toCalendarDay(criteria.terminatedTo),
        finishedFrom: toCalendarDay(criteria.finishedFrom),
        finishedTo: toCalendarDay(criteria.finishedTo),
        suspendedFrom: toCalendarDay(criteria.suspendedFrom),
        suspendedTo: toCalendarDay(criteria.suspendedTo),
        resumedFrom: toCalendarDay(criteria.resumedFrom),
        resumedTo: toCalendarDay(criteria.resumedTo),
        relatedConcession: toRelatedConcessionValue(
            criteria.hasRelatedConcession,
        ),
        sortBy: query.sortBy ?? "",
        sortDirection: query.order,
    };
}
