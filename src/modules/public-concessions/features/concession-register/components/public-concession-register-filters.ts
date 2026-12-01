import { tz } from "@date-fns/tz";
import { endOfDay, format, isValid, parse, startOfDay } from "date-fns";

import { registryTimeZone } from "@/building-blocks/application/format";
import {
    districts,
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { StringType } from "@/building-blocks/domain/string-type";
import {
    type ConcessionKind,
    isPublicConcessionStatus,
    isPublicConcessionSubjectType,
    isValidConcessionKind,
    type PublicConcessionFilterCriteria,
    type PublicConcessionSortColumn,
} from "../domain/public-concession-register-query";

export const publicConcessionFilterParam = {
    publicationNumber: "number",
    concessionName: "name",
    concedentName: "concedent",
    concessionaireName: "concessionaire",
    concessionKinds: "kind",
    subjectTypes: "subject",
    statuses: "status",
    districtIds: "district",
    municipalityIds: "municipality",
    settlementIds: "settlement",
    threshold: "threshold",
    relatedProcedure: "procedure",
    openedFrom: "openedFrom",
    openedTo: "openedTo",
    contractSignedFrom: "signedFrom",
    contractSignedTo: "signedTo",
    contractStartsFrom: "startsFrom",
    contractStartsTo: "startsTo",
    terminatedFrom: "terminatedFrom",
    terminatedTo: "terminatedTo",
} as const;

export const publicConcessionSortableColumns = [
    "openedAt",
    "publicationNumber",
    "concessionName",
    "status",
] as const satisfies readonly PublicConcessionSortColumn[];

/**
 * The register has no single free-text criterion — it searches by publication
 * number, concession name, concedent and concessionaire separately — so the
 * shared list query's `search` parameter is pointed at a name the register never
 * reads. Left at its `search` default it would be parsed into the query, then
 * written back into every pagination and filter link, advertising a filter the
 * register never applied.
 */
export const publicConcessionSearchParam = "unusedSearch";

/** Confluence §6.5 requires at least three characters in a text criterion. */
export const publicConcessionMinSearchLength = 3;

export const publicConcessionPageSize = 20;

/**
 * The tri-state threshold criterion as it travels in the URL. Words rather than
 * "true"/"false" keep the link readable and make "no preference" the natural
 * absence of the parameter.
 */
export const thresholdFilterValue = {
    above: "above",
    below: "below",
} as const;

/** The tri-state "has a related procedure" criterion, encoded the same way. */
export const relatedProcedureFilterValue = {
    with: "with",
    without: "without",
} as const;

/** The calendar-day encoding every date criterion uses in the register's URL. */
const dayParamFormat = "yyyy-MM-dd";

type SearchParams = Readonly<Record<string, string | undefined>>;

function parseText(value: string | undefined): string | undefined {
    const trimmed = value?.trim().slice(0, StringType.Text50) ?? "";

    return trimmed.length >= publicConcessionMinSearchLength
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

// A nomenclature id that no longer exists would silently widen the search to the
// whole register, so an unknown one is dropped exactly like an unknown enum
// value.
function parseNomenclatureIds(
    value: string | undefined,
    has: (id: string) => boolean,
): readonly string[] {
    if (!value) {
        return [];
    }

    const selected = new Set<string>();
    for (const candidate of value.split(",")) {
        if (has(candidate)) {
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
 * "ОТ следва да е по-ранна или равна на ДО" (Confluence §6.3). The search dialog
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

function parseRelatedProcedure(value: string | undefined): boolean | undefined {
    if (value === relatedProcedureFilterValue.with) {
        return true;
    }
    if (value === relatedProcedureFilterValue.without) {
        return false;
    }

    return undefined;
}

function toRelatedProcedureValue(
    hasRelatedProcedure: boolean | undefined,
): string | undefined {
    if (hasRelatedProcedure === undefined) {
        return undefined;
    }

    return hasRelatedProcedure
        ? relatedProcedureFilterValue.with
        : relatedProcedureFilterValue.without;
}

function formatRegistryDayParam(value: Date | undefined): string | undefined {
    return value
        ? format(value, dayParamFormat, { in: tz(registryTimeZone) })
        : undefined;
}

export function parsePublicConcessionFilters(
    searchParams: SearchParams,
): PublicConcessionFilterCriteria {
    const [openedFrom, openedTo] = parseDayRange(
        searchParams[publicConcessionFilterParam.openedFrom],
        searchParams[publicConcessionFilterParam.openedTo],
    );
    const [contractSignedFrom, contractSignedTo] = parseDayRange(
        searchParams[publicConcessionFilterParam.contractSignedFrom],
        searchParams[publicConcessionFilterParam.contractSignedTo],
    );
    const [contractStartsFrom, contractStartsTo] = parseDayRange(
        searchParams[publicConcessionFilterParam.contractStartsFrom],
        searchParams[publicConcessionFilterParam.contractStartsTo],
    );
    const [terminatedFrom, terminatedTo] = parseDayRange(
        searchParams[publicConcessionFilterParam.terminatedFrom],
        searchParams[publicConcessionFilterParam.terminatedTo],
    );

    return {
        publicationNumber: parseText(
            searchParams[publicConcessionFilterParam.publicationNumber],
        ),
        concessionName: parseText(
            searchParams[publicConcessionFilterParam.concessionName],
        ),
        concedentName: parseText(
            searchParams[publicConcessionFilterParam.concedentName],
        ),
        concessionaireName: parseText(
            searchParams[publicConcessionFilterParam.concessionaireName],
        ),
        concessionKinds: parseMultiValue<ConcessionKind>(
            searchParams[publicConcessionFilterParam.concessionKinds],
            isValidConcessionKind,
        ),
        subjectTypes: parseMultiValue(
            searchParams[publicConcessionFilterParam.subjectTypes],
            isPublicConcessionSubjectType,
        ),
        statuses: parseMultiValue(
            searchParams[publicConcessionFilterParam.statuses],
            isPublicConcessionStatus,
        ),
        districtIds: parseNomenclatureIds(
            searchParams[publicConcessionFilterParam.districtIds],
            districts.has,
        ),
        municipalityIds: parseNomenclatureIds(
            searchParams[publicConcessionFilterParam.municipalityIds],
            municipalities.has,
        ),
        settlementIds: parseNomenclatureIds(
            searchParams[publicConcessionFilterParam.settlementIds],
            settlements.has,
        ),
        isAboveEuropeanThreshold: parseThreshold(
            searchParams[publicConcessionFilterParam.threshold],
        ),
        hasRelatedProcedure: parseRelatedProcedure(
            searchParams[publicConcessionFilterParam.relatedProcedure],
        ),
        openedFrom,
        openedTo,
        contractSignedFrom,
        contractSignedTo,
        contractStartsFrom,
        contractStartsTo,
        terminatedFrom,
        terminatedTo,
    };
}

/**
 * The URL parameters the parsed criteria came from, so pagination links carry
 * the applied filters. Rebuilt from the validated criteria rather than copied
 * from the raw URL, so a dropped value never survives in a link.
 */
export function publicConcessionFiltersToSearchParams(
    criteria: PublicConcessionFilterCriteria,
): Record<string, string | undefined> {
    const params: Record<string, string | undefined> = {};

    const setValue = (param: string, value: string | undefined) => {
        if (value) {
            params[param] = value;
        }
    };

    setValue(
        publicConcessionFilterParam.publicationNumber,
        criteria.publicationNumber,
    );
    setValue(
        publicConcessionFilterParam.concessionName,
        criteria.concessionName,
    );
    setValue(publicConcessionFilterParam.concedentName, criteria.concedentName);
    setValue(
        publicConcessionFilterParam.concessionaireName,
        criteria.concessionaireName,
    );
    setValue(
        publicConcessionFilterParam.concessionKinds,
        criteria.concessionKinds?.join(","),
    );
    setValue(
        publicConcessionFilterParam.subjectTypes,
        criteria.subjectTypes?.join(","),
    );
    setValue(
        publicConcessionFilterParam.statuses,
        criteria.statuses?.join(","),
    );
    setValue(
        publicConcessionFilterParam.districtIds,
        criteria.districtIds?.join(","),
    );
    setValue(
        publicConcessionFilterParam.municipalityIds,
        criteria.municipalityIds?.join(","),
    );
    setValue(
        publicConcessionFilterParam.settlementIds,
        criteria.settlementIds?.join(","),
    );
    setValue(
        publicConcessionFilterParam.threshold,
        toThresholdValue(criteria.isAboveEuropeanThreshold),
    );
    setValue(
        publicConcessionFilterParam.relatedProcedure,
        toRelatedProcedureValue(criteria.hasRelatedProcedure),
    );
    setValue(
        publicConcessionFilterParam.openedFrom,
        formatRegistryDayParam(criteria.openedFrom),
    );
    setValue(
        publicConcessionFilterParam.openedTo,
        formatRegistryDayParam(criteria.openedTo),
    );
    setValue(
        publicConcessionFilterParam.contractSignedFrom,
        formatRegistryDayParam(criteria.contractSignedFrom),
    );
    setValue(
        publicConcessionFilterParam.contractSignedTo,
        formatRegistryDayParam(criteria.contractSignedTo),
    );
    setValue(
        publicConcessionFilterParam.contractStartsFrom,
        formatRegistryDayParam(criteria.contractStartsFrom),
    );
    setValue(
        publicConcessionFilterParam.contractStartsTo,
        formatRegistryDayParam(criteria.contractStartsTo),
    );
    setValue(
        publicConcessionFilterParam.terminatedFrom,
        formatRegistryDayParam(criteria.terminatedFrom),
    );
    setValue(
        publicConcessionFilterParam.terminatedTo,
        formatRegistryDayParam(criteria.terminatedTo),
    );

    return params;
}
