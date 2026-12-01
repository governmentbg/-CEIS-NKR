import "server-only";

import { TZDate } from "@date-fns/tz";
import { registryTimeZone } from "@/building-blocks/application/format";
import { parseListQueryParams } from "@/building-blocks/application/validation";
import {
    type ApplicationLogModuleType,
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import {
    applicationLogPageSizes,
    applicationLogSearchParamNames,
    applicationLogSortableColumns,
    defaultApplicationLogPageSize,
    defaultApplicationLogSearchScope,
    isApplicationLogSearchScope,
} from "../domain/application-log-search";
import type { ApplicationLogListQuery } from "../infrastructure/application-log-read-only-repository";

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Turns the log screen's raw, untrusted URL parameters into a repository query.
 * Like the shared list-query parser it never rejects: an unknown module, action,
 * scope, or date silently drops out of the filter instead of failing the page,
 * because the whole filter state lives in a shareable, hand-editable URL.
 */
export function parseApplicationLogQuery(
    searchParams: Readonly<Record<string, string | undefined>>,
): ApplicationLogListQuery {
    const listQuery = parseListQueryParams({
        searchParams,
        sortableColumns: applicationLogSortableColumns,
        pageSize: defaultApplicationLogPageSize,
        allowedPageSizes: applicationLogPageSizes,
        pageParam: applicationLogSearchParamNames.page,
        pageSizeParam: applicationLogSearchParamNames.pageSize,
        sortParam: applicationLogSearchParamNames.sort,
        dirParam: applicationLogSearchParamNames.direction,
        searchParam: applicationLogSearchParamNames.search,
    });

    const scope = searchParams[applicationLogSearchParamNames.scope];

    return {
        ...listQuery,
        searchScope: isApplicationLogSearchScope(scope)
            ? scope
            : defaultApplicationLogSearchScope,
        moduleType: parseModuleType(
            searchParams[applicationLogSearchParamNames.module],
        ),
        operationType: parseOperationType(
            searchParams[applicationLogSearchParamNames.action],
        ),
        createdFrom: parseDayBoundary(
            searchParams[applicationLogSearchParamNames.from],
            "start",
        ),
        createdTo: parseDayBoundary(
            searchParams[applicationLogSearchParamNames.to],
            "end",
        ),
    };
}

function parseModuleType(
    value: string | undefined,
): ApplicationLogModuleType | undefined {
    return Object.values(applicationLogModuleType).find(
        (moduleType) => moduleType === value,
    );
}

function parseOperationType(
    value: string | undefined,
): ApplicationLogOperationType | undefined {
    return Object.values(applicationLogOperationType).find(
        (operationType) => operationType === value,
    );
}

/**
 * Resolves a `yyyy-MM-dd` filter value to the instant that bounds that calendar
 * day in registry time, so a range picked in Bulgaria selects the Bulgarian day
 * regardless of the server's own zone.
 */
function parseDayBoundary(
    value: string | undefined,
    boundary: "start" | "end",
): Date | undefined {
    if (!value || !isoDatePattern.test(value)) {
        return undefined;
    }

    const [year, month, day] = value.split("-").map(Number);
    const date =
        boundary === "start"
            ? new TZDate(year, month - 1, day, 0, 0, 0, 0, registryTimeZone)
            : new TZDate(
                  year,
                  month - 1,
                  day,
                  23,
                  59,
                  59,
                  999,
                  registryTimeZone,
              );

    // A value such as "2026-02-31" rolls over into the next month; rejecting it
    // keeps a hand-edited URL from filtering by a day the user never picked.
    if (
        Number.isNaN(date.getTime()) ||
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return undefined;
    }

    return new Date(date.getTime());
}
