"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";

const defaultTabQueryParam = "tab";

type NkrTab<TId extends string> = {
    readonly id: TId;
    readonly label: Keyword;
    readonly unlocked?: boolean;
};

type NkrTabStripProps<TId extends string> = {
    readonly tabs: ReadonlyArray<NkrTab<TId>>;
    readonly activeTabId: TId;
    readonly onSelectAction: (tabId: TId) => void;
    readonly ariaLabel: Keyword;
    readonly idPrefix: string;
};

function tabElementId(idPrefix: string, tabId: string) {
    return `${idPrefix}-tab-${tabId}`;
}

function tabPanelElementId(idPrefix: string, tabId: string) {
    return `${idPrefix}-tabpanel-${tabId}`;
}

function NkrTabStrip<TId extends string>({
    tabs,
    activeTabId,
    onSelectAction,
    ariaLabel,
    idPrefix,
}: NkrTabStripProps<TId>) {
    const t = useTranslator();

    return (
        <div
            aria-label={t(ariaLabel)}
            className="flex gap-1 border-b border-slate-200"
            role="tablist"
        >
            {/* Consumers mount only the active panel, so aria-controls is set
                on the active tab alone to avoid referencing absent elements. */}
            {tabs.map((tab) => {
                const active = tab.id === activeTabId;
                const unlocked = tab.unlocked ?? true;

                return (
                    <button
                        aria-controls={
                            active
                                ? tabPanelElementId(idPrefix, tab.id)
                                : undefined
                        }
                        aria-selected={active}
                        className={cn(
                            "relative -mb-px min-h-11 px-4 text-sm font-bold transition-colors",
                            active
                                ? "text-blue-900"
                                : "text-muted-foreground hover:text-blue-900",
                            !unlocked &&
                                "cursor-not-allowed opacity-40 hover:text-muted-foreground",
                        )}
                        disabled={!unlocked}
                        id={tabElementId(idPrefix, tab.id)}
                        key={tab.id}
                        onClick={() => onSelectAction(tab.id)}
                        role="tab"
                        type="button"
                    >
                        {t(tab.label)}
                        <span
                            aria-hidden="true"
                            className={cn(
                                "absolute inset-x-0 bottom-0 h-0.5 rounded-full transition",
                                active ? "bg-orange-500" : "bg-transparent",
                            )}
                        />
                    </button>
                );
            })}
        </div>
    );
}

// Keeps the active tab in the URL so a tab selection survives a refresh and can
// be linked to. Uses `replace` rather than `push` so tab switching does not fill
// the history stack, and preserves any unrelated search params.
function useTabQueryParam<TId extends string>({
    tabIds,
    defaultTabId,
    queryParam = defaultTabQueryParam,
}: {
    readonly tabIds: ReadonlyArray<TId>;
    readonly defaultTabId: TId;
    readonly queryParam?: string;
}): { readonly activeTabId: TId; readonly selectTab: (tabId: TId) => void } {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const requestedTab = searchParams.get(queryParam);
    const activeTabId =
        tabIds.find((tabId) => tabId === requestedTab) ?? defaultTabId;

    const selectTab = useCallback(
        (tabId: TId) => {
            const params = new URLSearchParams(searchParams);
            params.set(queryParam, tabId);
            router.replace(`${pathname}?${params.toString()}`, {
                scroll: false,
            });
        },
        [pathname, queryParam, router, searchParams],
    );

    return { activeTabId, selectTab };
}

export type { NkrTab, NkrTabStripProps };
export { NkrTabStrip, tabElementId, tabPanelElementId, useTabQueryParam };
