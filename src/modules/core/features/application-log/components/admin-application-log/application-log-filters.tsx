"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useTransition } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    formatIsoCalendarDate,
    parseIsoCalendarDate,
} from "@/building-blocks/domain/calendar-date";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";

type ApplicationLogFilterOptionModel = {
    readonly value: string;
    readonly label: string;
};

type ApplicationLogFilterOptionGroupModel = {
    readonly id: string;
    readonly label: string;
    readonly options: readonly ApplicationLogFilterOptionModel[];
};

type ApplicationLogFilterParamNames = {
    readonly page: string;
    readonly pageSize: string;
    readonly search: string;
    readonly scope: string;
    readonly module: string;
    readonly action: string;
    readonly from: string;
    readonly to: string;
};

type ApplicationLogFiltersProps = {
    readonly paramNames: ApplicationLogFilterParamNames;
    readonly moduleOptions: readonly ApplicationLogFilterOptionModel[];
    readonly actionOptions: readonly (
        | ApplicationLogFilterOptionModel
        | ApplicationLogFilterOptionGroupModel
    )[];
    readonly module: string | null;
    readonly action: string | null;
    /** Selected day as `yyyy-MM-dd`, kept as text so the calendar day survives the round trip. */
    readonly from: string | null;
    readonly to: string | null;
};

type ApplicationLogSearchScopeFilterProps = {
    readonly paramNames: ApplicationLogFilterParamNames;
    readonly options: readonly ApplicationLogFilterOptionModel[];
    readonly scope: string;
};

type ApplicationLogPageSizeFilterProps = {
    readonly paramNames: ApplicationLogFilterParamNames;
    readonly options: readonly ApplicationLogFilterOptionModel[];
    readonly pageSize: string;
};

const allValue = "all";

/**
 * Shared URL writer for every application log control: each one writes its value
 * into the query string and clears the page parameter, so filtering always
 * restarts at page 1 and the whole filter state stays shareable and bookmarkable
 * — the same contract the shared table search and column filter follow.
 */
function useApplicationLogFilterParams(
    paramNames: ApplicationLogFilterParamNames,
) {
    const pathname = usePathname();
    const router = useRouter();
    const params = useSearchParams();
    const [, startTransition] = useTransition();

    function applyParams(updates: Record<string, string | undefined>) {
        const next = new URLSearchParams(params.toString());

        for (const [name, value] of Object.entries(updates)) {
            if (value) {
                next.set(name, value);
            } else {
                next.delete(name);
            }
        }
        next.delete(paramNames.page);

        const query = next.toString();
        startTransition(() => {
            router.replace(query ? `?${query}` : pathname);
        });
    }

    function clearAll() {
        startTransition(() => {
            router.replace(pathname);
        });
    }

    return { params, applyParams, clearAll };
}

export function ApplicationLogSearchScopeFilter({
    paramNames,
    options,
    scope,
}: ApplicationLogSearchScopeFilterProps) {
    const t = useTranslator();
    const { applyParams } = useApplicationLogFilterParams(paramNames);

    return (
        <NkrRadioGroup
            label={t(str.core.applicationLog.searchIn)}
            options={options}
            value={scope}
            onValueChange={(next) => applyParams({ [paramNames.scope]: next })}
            className="flex w-auto flex-wrap items-center gap-x-6 gap-y-2 *:w-auto"
        />
    );
}

export function ApplicationLogPageSizeFilter({
    paramNames,
    options,
    pageSize,
}: ApplicationLogPageSizeFilterProps) {
    const t = useTranslator();
    const selectId = useId();
    const { applyParams } = useApplicationLogFilterParams(paramNames);

    return (
        <div className="w-20">
            <label className="sr-only" htmlFor={selectId}>
                {t(str.core.applicationLog.pageSize)}
            </label>
            <NkrSelect
                id={selectId}
                options={options}
                value={pageSize}
                triggerClassName="h-9 px-2"
                onValueChange={(next) =>
                    applyParams({ [paramNames.pageSize]: String(next) })
                }
            />
        </div>
    );
}

export function ApplicationLogFilters({
    paramNames,
    moduleOptions,
    actionOptions,
    module,
    action,
    from,
    to,
}: ApplicationLogFiltersProps) {
    const t = useTranslator();
    const { params, applyParams, clearAll } =
        useApplicationLogFilterParams(paramNames);

    const hasAnyFilter =
        params.get(paramNames.search) !== null ||
        params.get(paramNames.scope) !== null ||
        params.get(paramNames.module) !== null ||
        params.get(paramNames.action) !== null ||
        params.get(paramNames.from) !== null ||
        params.get(paramNames.to) !== null ||
        params.get(paramNames.pageSize) !== null;

    return (
        <div className="grid gap-4 md:grid-cols-2">
            <NkrSelect
                label={t(str.core.applicationLog.table.module)}
                options={[
                    {
                        value: allValue,
                        label: t(str.core.applicationLog.allModules),
                    },
                    ...moduleOptions,
                ]}
                value={module ?? allValue}
                onValueChange={(next) =>
                    applyParams({
                        [paramNames.module]:
                            next === allValue ? undefined : String(next),
                        // The action list is scoped to the module, so a module
                        // change would otherwise leave an action selected that
                        // the new module can never produce.
                        [paramNames.action]: undefined,
                    })
                }
            />
            <NkrSelect
                label={t(str.core.applicationLog.table.action)}
                options={[
                    {
                        value: allValue,
                        label: t(str.core.applicationLog.allActions),
                    },
                    ...actionOptions,
                ]}
                value={action ?? allValue}
                onValueChange={(next) =>
                    applyParams({
                        [paramNames.action]:
                            next === allValue ? undefined : String(next),
                    })
                }
            />
            <NkrDatePicker
                label={str.core.applicationLog.dateFrom}
                value={from ? parseIsoCalendarDate(from) : null}
                onValueChange={(date) =>
                    applyParams({
                        [paramNames.from]: date
                            ? formatIsoCalendarDate(date)
                            : undefined,
                    })
                }
            />
            <NkrDatePicker
                label={str.core.applicationLog.dateTo}
                value={to ? parseIsoCalendarDate(to) : null}
                onValueChange={(date) =>
                    applyParams({
                        [paramNames.to]: date
                            ? formatIsoCalendarDate(date)
                            : undefined,
                    })
                }
            />
            <div className="flex md:col-span-2">
                <Button
                    type="button"
                    emphasis="tertiary"
                    disabled={!hasAnyFilter}
                    onClick={clearAll}
                    className="w-full md:w-auto"
                >
                    {t(str.core.applicationLog.clearFilters)}
                </Button>
            </div>
        </div>
    );
}
