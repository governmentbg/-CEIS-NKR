"use client";

import { IconFilter, IconFilterFilled } from "@tabler/icons-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import { cn } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";

type NkrTableFilterOption = {
    /** Value written to the URL (a DB/enum value, not displayed copy). */
    readonly value: string;
    /** Localization keyword for the option's label. */
    readonly keyword: Keyword;
};

type NkrTableFilterSection = {
    /** Query parameter that carries this section's selected values (comma-separated). */
    readonly param: string;
    /** Selectable options for this section. */
    readonly options: ReadonlyArray<NkrTableFilterOption>;
    /** Localization keyword for the section heading. */
    readonly label: Keyword;
};

type NkrTableFilterProps = {
    /** Independent filter sections rendered together under a single trigger. */
    readonly sections: ReadonlyArray<NkrTableFilterSection>;
    /** Localization keyword for the trigger's accessible label. */
    readonly label: Keyword;
    /** Page parameter cleared when a selection changes (resets to page 1). Defaults to "page". */
    readonly pageParam?: string;
    readonly className?: string;
};

/**
 * URL-driven, multi-select column filter for tables. Each section's selected
 * values live in its own query parameter as a comma-separated list. Changing a
 * selection preserves every other parameter (search/sort/pagination) and clears
 * `pageParam` so results start at page 1, mirroring {@link NkrTableSearch}. Uses
 * `router.replace` so toggling options doesn't flood the browser history.
 */
function NkrTableFilter({
    sections,
    label,
    pageParam = "page",
    className,
}: NkrTableFilterProps) {
    const pathname = usePathname();
    const router = useRouter();
    const params = useSearchParams();
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const [, startTransition] = useTransition();

    // Keep only values that map to a current option, so a stale/hand-edited URL
    // value can't appear selected with no matching checkbox.
    const selectedBySection = useMemo(
        () =>
            sections.map((section) => {
                const allowed = new Set(
                    section.options.map((option) => option.value),
                );
                return (params.get(section.param) ?? "")
                    .split(",")
                    .filter((value) => allowed.has(value));
            }),
        [sections, params],
    );
    const hasSelection = selectedBySection.some((values) => values.length > 0);

    function handleValuesChange(param: string, nextValues: string[]) {
        const next = new URLSearchParams(params.toString());
        if (nextValues.length) {
            next.set(param, nextValues.join(","));
        } else {
            next.delete(param);
        }
        // A filter change reorders/narrows the list, so the current page offset
        // is meaningless; reset to page 1 (same rule as search/sort).
        next.delete(pageParam);

        const query = next.toString();
        startTransition(() => {
            router.replace(query ? `?${query}` : pathname);
        });
    }

    const Icon = hasSelection ? IconFilterFilled : IconFilter;
    const accessibleLabel = t(label);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        emphasis="tertiary"
                        size="icon"
                        aria-label={accessibleLabel}
                        className={cn(
                            hasSelection && "bg-blue-100 text-blue-900",
                            className,
                        )}
                    />
                }
            >
                <Icon className="size-4" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="end" className="grid w-56 gap-4">
                {sections.map((section, index) => (
                    <NkrCheckboxGroup
                        key={section.param}
                        label={t(section.label)}
                        options={section.options.map((option) => ({
                            value: option.value,
                            label: t(option.keyword),
                        }))}
                        values={selectedBySection[index]}
                        onValuesChange={(nextValues) =>
                            handleValuesChange(section.param, nextValues)
                        }
                    />
                ))}
            </PopoverContent>
        </Popover>
    );
}

export type {
    NkrTableFilterOption,
    NkrTableFilterProps,
    NkrTableFilterSection,
};
export { NkrTableFilter };
