"use client";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";

type PublicMapViewToggleOption<TId extends string> = {
    readonly id: TId;
    readonly label: Keyword;
    readonly count?: number;
};

type PublicMapViewToggleProps<TId extends string> = {
    readonly options: readonly [
        PublicMapViewToggleOption<TId>,
        PublicMapViewToggleOption<TId>,
    ];
    readonly activeOptionId: TId;
    readonly onSelectAction: (optionId: TId) => void;
    readonly ariaLabel: Keyword;
};

function PublicMapViewToggle<TId extends string>({
    options,
    activeOptionId,
    onSelectAction,
    ariaLabel,
}: PublicMapViewToggleProps<TId>) {
    const t = useTranslator();
    const activeIndex = options.findIndex(
        (option) => option.id === activeOptionId,
    );

    return (
        <fieldset
            aria-label={t(ariaLabel)}
            className="relative inline-grid grid-cols-2 justify-self-start rounded-full border border-slate-200 bg-slate-100 p-0.5"
        >
            <span
                aria-hidden="true"
                className="absolute inset-y-0.5 left-0.5 w-[calc(50%-0.0625rem)] rounded-full bg-blue-900 transition-transform duration-200 ease-out"
                style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
            {options.map((option) => {
                const active = option.id === activeOptionId;

                return (
                    <button
                        aria-pressed={active}
                        className={cn(
                            "relative z-10 min-h-8 rounded-full px-3 text-sm font-bold transition-colors",
                            active
                                ? "text-white"
                                : "text-muted-foreground hover:text-blue-900",
                        )}
                        key={option.id}
                        onClick={() => onSelectAction(option.id)}
                        type="button"
                    >
                        {t(option.label)}
                        {typeof option.count === "number" &&
                            ` (${option.count})`}
                    </button>
                );
            })}
        </fieldset>
    );
}

export type { PublicMapViewToggleOption };
export { PublicMapViewToggle };
