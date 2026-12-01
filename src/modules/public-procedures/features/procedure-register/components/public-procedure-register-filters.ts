import { tz } from "@date-fns/tz";
import { endOfDay, format, isValid, parse, startOfDay } from "date-fns";

import { registryTimeZone } from "@/building-blocks/application/format";
import { StringType } from "@/building-blocks/domain/string-type";
import {
    type ConcessionKind,
    isPublicProcedureStatus,
    isValidConcessionKind,
    isPublicConcessionSubjectType as isValidConcessionSubjectType,
    isPublicProcedureType as isValidProcedureType,
    PublicProcedureBatchStatus,
    type PublicProcedureFilterCriteria,
    type PublicProcedureSortColumn,
} from "../domain/public-procedure-register-query";

export const publicProcedureFilterParam = {
    publicationNumber: "number",
    concessionName: "name",
    concedentName: "concedent",
    concessionKinds: "kind",
    procedureTypes: "type",
    subjectTypes: "subject",
    threshold: "threshold",
    statuses: "status",
    batchStatus: "batch",
    openedFrom: "openedFrom",
    openedTo: "openedTo",
    terminatedFrom: "terminatedFrom",
    terminatedTo: "terminatedTo",
    finishedFrom: "finishedFrom",
    finishedTo: "finishedTo",
    suspendedFrom: "suspendedFrom",
    suspendedTo: "suspendedTo",
    resumedFrom: "resumedFrom",
    resumedTo: "resumedTo",
    relatedConcession: "concession",
} as const;

export const publicProcedureSortableColumns = [
    "noticePublishedAt",
    "publicationNumber",
    "concessionName",
    "status",
] as const satisfies readonly PublicProcedureSortColumn[];

/**
 * The register has no single free-text criterion — it searches by publication
 * number, concession name and concedent name separately — so the shared list
 * query's `search` parameter is pointed at a name the register never reads.
 * Left at its `search` default it would be parsed into the query, then written
 * back into every pagination and filter link, advertising a filter the register
 * never applied.
 */
export const publicProcedureSearchParam = "unusedSearch";

/** Confluence §5.5 requires at least three characters in a text criterion. */
export const publicProcedureMinSearchLength = 3;

export const publicProcedurePageSize = 20;

/**
 * The tri-state threshold criterion as it travels in the URL. Words rather than
 * "true"/"false" keep the link readable and make "no preference" the natural
 * absence of the parameter.
 */
export const thresholdFilterValue = {
    above: "above",
    below: "below",
} as const;

/**
 * Whether the procedure produced a concession, as the criterion travels in the
 * URL. Tri-state like the threshold above: the absent parameter means both.
 */
export const relatedConcessionFilterValue = {
    with: "with",
    without: "without",
} as const;

/**
 * The registry file status criterion as it travels in the URL, the same shape
 * as the threshold: two words, and "no preference" is the parameter's absence.
 */
export const batchStatusFilterValue = {
    open: "open",
    closed: "closed",
} as const;

/** The calendar-day encoding every date criterion uses in the register's URL. */
const dayParamFormat = "yyyy-MM-dd";

type SearchParams = Readonly<Record<string, string | undefined>>;

function parseText(value: string | undefined): string | undefined {
    const trimmed = value?.trim().slice(0, StringType.Text50) ?? "";

    return trimmed.length >= publicProcedureMinSearchLength
        ? trimmed
        : undefined;
}

function parseMultiValue<TValue extends string>(
    value: string | undefined,
    isValidValue: (candidate: string) => candidate is TValue,
): readonly TValue[] {
    if (!value) {
        return [];
    }

    const selected = new Set<TValue>();
    for (const candidate of value.split(",")) {
        if (isValidValue(candidate)) {
            selected.add(candidate);
        }
    }

    return [...selected];
}

function parseDay(value: string | undefined): Date | undefined {
    if (!value) {
        return undefined;
    }

    const parsed = parse(value, dayParamFormat, new Date(), {
        in: tz(registryTimeZone),
    });

    return isValid(parsed) ? parsed : undefined;
}

// A day in the URL is a Bulgarian calendar day, so its bounds are resolved in
// the registry's zone rather than UTC: parsing "2026-02-04" naively would start
// the range at 02:00 Sofia and silently drop that morning's notices.
function toDayBoundary(
    day: Date | undefined,
    resolveBoundary: typeof startOfDay,
): Date | undefined {
    return day
        ? new Date(resolveBoundary(day, { in: tz(registryTimeZone) }).getTime())
        : undefined;
}

/**
 * "ОТ следва да е по-ранна или равна на ДО" (Confluence §5.3). The search dialog
 * blocks a reversed pair before it can be submitted, so one here came from a
 * hand-edited or stale URL. It is kept verbatim rather than swapped or dropped:
 * swapping would answer a question the link did not ask, and dropping it would
 * silently widen the search to the whole register. Kept as-is, the range simply
 * matches nothing, which is what a period that ends before it starts contains.
 */
export function isReversedDayRange(
    fromDay: Date | undefined,
    toDay: Date | undefined,
): boolean {
    return Boolean(fromDay && toDay && fromDay > toDay);
}

function parseDayRange(
    fromValue: string | undefined,
    toValue: string | undefined,
): readonly [Date | undefined, Date | undefined] {
    return [
        toDayBoundary(parseDay(fromValue), startOfDay),
        toDayBoundary(parseDay(toValue), endOfDay),
    ];
}

function parseThreshold(value: string | undefined): boolean | undefined {
    if (value === thresholdFilterValue.above) {
        return true;
    }
    if (value === thresholdFilterValue.below) {
        return false;
    }

    return undefined;
}

function parseRelatedConcession(
    value: string | undefined,
): boolean | undefined {
    if (value === relatedConcessionFilterValue.with) {
        return true;
    }
    if (value === relatedConcessionFilterValue.without) {
        return false;
    }

    return undefined;
}

function toRelatedConcessionValue(
    hasRelatedConcession: boolean | undefined,
): string | undefined {
    if (hasRelatedConcession === undefined) {
        return undefined;
    }

    return hasRelatedConcession
        ? relatedConcessionFilterValue.with
        : relatedConcessionFilterValue.without;
}

function toThresholdValue(
    isAboveEuropeanThreshold: boolean | undefined,
): string | undefined {
    if (isAboveEuropeanThreshold === undefined) {
        return undefined;
    }

    return isAboveEuropeanThreshold
        ? thresholdFilterValue.above
        : thresholdFilterValue.below;
}

function parseBatchStatus(
    value: string | undefined,
): PublicProcedureBatchStatus | undefined {
    if (value === batchStatusFilterValue.open) {
        return PublicProcedureBatchStatus.Open;
    }
    if (value === batchStatusFilterValue.closed) {
        return PublicProcedureBatchStatus.Closed;
    }

    return undefined;
}

function toBatchStatusValue(
    batchStatus: PublicProcedureBatchStatus | undefined,
): string | undefined {
    switch (batchStatus) {
        case PublicProcedureBatchStatus.Open:
            return batchStatusFilterValue.open;
        case PublicProcedureBatchStatus.Closed:
            return batchStatusFilterValue.closed;
        default:
            return undefined;
    }
}

function formatRegistryDayParam(value: Date | undefined): string | undefined {
    return value
        ? format(value, dayParamFormat, { in: tz(registryTimeZone) })
        : undefined;
}

export function parsePublicProcedureFilters(
    searchParams: SearchParams,
): PublicProcedureFilterCriteria {
    const [openedFrom, openedTo] = parseDayRange(
        searchParams[publicProcedureFilterParam.openedFrom],
        searchParams[publicProcedureFilterParam.openedTo],
    );
    const [terminatedFrom, terminatedTo] = parseDayRange(
        searchParams[publicProcedureFilterParam.terminatedFrom],
        searchParams[publicProcedureFilterParam.terminatedTo],
    );
    const [finishedFrom, finishedTo] = parseDayRange(
        searchParams[publicProcedureFilterParam.finishedFrom],
        searchParams[publicProcedureFilterParam.finishedTo],
    );
    const [suspendedFrom, suspendedTo] = parseDayRange(
        searchParams[publicProcedureFilterParam.suspendedFrom],
        searchParams[publicProcedureFilterParam.suspendedTo],
    );
    const [resumedFrom, resumedTo] = parseDayRange(
        searchParams[publicProcedureFilterParam.resumedFrom],
        searchParams[publicProcedureFilterParam.resumedTo],
    );

    return {
        publicationNumber: parseText(
            searchParams[publicProcedureFilterParam.publicationNumber],
        ),
        concessionName: parseText(
            searchParams[publicProcedureFilterParam.concessionName],
        ),
        concedentName: parseText(
            searchParams[publicProcedureFilterParam.concedentName],
        ),
        concessionKinds: parseMultiValue<ConcessionKind>(
            searchParams[publicProcedureFilterParam.concessionKinds],
            isValidConcessionKind,
        ),
        procedureTypes: parseMultiValue(
            searchParams[publicProcedureFilterParam.procedureTypes],
            isValidProcedureType,
        ),
        subjectTypes: parseMultiValue(
            searchParams[publicProcedureFilterParam.subjectTypes],
            isValidConcessionSubjectType,
        ),
        isAboveEuropeanThreshold: parseThreshold(
            searchParams[publicProcedureFilterParam.threshold],
        ),
        statuses: parseMultiValue(
            searchParams[publicProcedureFilterParam.statuses],
            isPublicProcedureStatus,
        ),
        batchStatus: parseBatchStatus(
            searchParams[publicProcedureFilterParam.batchStatus],
        ),
        openedFrom,
        openedTo,
        terminatedFrom,
        terminatedTo,
        finishedFrom,
        finishedTo,
        suspendedFrom,
        suspendedTo,
        resumedFrom,
        resumedTo,
        hasRelatedConcession: parseRelatedConcession(
            searchParams[publicProcedureFilterParam.relatedConcession],
        ),
    };
}

/**
 * The URL parameters the parsed criteria came from, so pagination links carry
 * the applied filters. Rebuilt from the validated criteria rather than copied
 * from the raw URL, so a dropped value never survives in a link.
 */
export function publicProcedureFiltersToSearchParams(
    criteria: PublicProcedureFilterCriteria,
): Record<string, string | undefined> {
    const params: Record<string, string | undefined> = {};

    const setValue = (param: string, value: string | undefined) => {
        if (value) {
            params[param] = value;
        }
    };

    setValue(
        publicProcedureFilterParam.publicationNumber,
        criteria.publicationNumber,
    );
    setValue(
        publicProcedureFilterParam.concessionName,
        criteria.concessionName,
    );
    setValue(publicProcedureFilterParam.concedentName, criteria.concedentName);
    setValue(
        publicProcedureFilterParam.concessionKinds,
        criteria.concessionKinds?.join(","),
    );
    setValue(
        publicProcedureFilterParam.procedureTypes,
        criteria.procedureTypes?.join(","),
    );
    setValue(
        publicProcedureFilterParam.subjectTypes,
        criteria.subjectTypes?.join(","),
    );
    setValue(
        publicProcedureFilterParam.threshold,
        toThresholdValue(criteria.isAboveEuropeanThreshold),
    );
    setValue(publicProcedureFilterParam.statuses, criteria.statuses?.join(","));
    setValue(
        publicProcedureFilterParam.batchStatus,
        toBatchStatusValue(criteria.batchStatus),
    );
    setValue(
        publicProcedureFilterParam.openedFrom,
        formatRegistryDayParam(criteria.openedFrom),
    );
    setValue(
        publicProcedureFilterParam.openedTo,
        formatRegistryDayParam(criteria.openedTo),
    );
    setValue(
        publicProcedureFilterParam.terminatedFrom,
        formatRegistryDayParam(criteria.terminatedFrom),
    );
    setValue(
        publicProcedureFilterParam.terminatedTo,
        formatRegistryDayParam(criteria.terminatedTo),
    );
    setValue(
        publicProcedureFilterParam.finishedFrom,
        formatRegistryDayParam(criteria.finishedFrom),
    );
    setValue(
        publicProcedureFilterParam.finishedTo,
        formatRegistryDayParam(criteria.finishedTo),
    );
    setValue(
        publicProcedureFilterParam.suspendedFrom,
        formatRegistryDayParam(criteria.suspendedFrom),
    );
    setValue(
        publicProcedureFilterParam.suspendedTo,
        formatRegistryDayParam(criteria.suspendedTo),
    );
    setValue(
        publicProcedureFilterParam.resumedFrom,
        formatRegistryDayParam(criteria.resumedFrom),
    );
    setValue(
        publicProcedureFilterParam.resumedTo,
        formatRegistryDayParam(criteria.resumedTo),
    );
    setValue(
        publicProcedureFilterParam.relatedConcession,
        toRelatedConcessionValue(criteria.hasRelatedConcession),
    );

    return params;
}
