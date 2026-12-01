"use client";

import { useState } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";

const searchTab = {
    procedures: "procedures",
    concessions: "concessions",
} as const;

type SearchTab = (typeof searchTab)[keyof typeof searchTab];

const searchTabOrder = [searchTab.procedures, searchTab.concessions] as const;

function toTabId(tab: SearchTab): string {
    return `public-register-search-tab-${tab}`;
}

function toPanelId(tab: SearchTab): string {
    return `public-register-search-panel-${tab}`;
}

function toArrowKeyStep(key: string): number {
    if (key === "ArrowRight") {
        return 1;
    }

    return key === "ArrowLeft" ? -1 : 0;
}

// Only the selected tab is reachable by Tab; the arrow keys move between them
// and select as they go, which is the tabs pattern browsers and screen readers
// expect (WAI-ARIA "Tabs with Automatic Activation").
function SearchTabButton({
    isActive,
    label,
    tab,
    onSelect,
}: {
    readonly isActive: boolean;
    readonly label: string;
    readonly tab: SearchTab;
    readonly onSelect: (tab: SearchTab) => void;
}) {
    function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
        const step = toArrowKeyStep(event.key);
        if (step === 0) {
            return;
        }

        event.preventDefault();
        const current = searchTabOrder.indexOf(tab);
        const next =
            searchTabOrder[
                (current + step + searchTabOrder.length) % searchTabOrder.length
            ];
        onSelect(next);
        document.getElementById(toTabId(next))?.focus();
    }

    return (
        <button
            aria-controls={toPanelId(tab)}
            aria-selected={isActive}
            className={cn(
                "min-h-11 flex-1 rounded-t-lg px-4 text-sm font-bold transition-colors",
                isActive
                    ? "bg-blacks-200 text-blue-900"
                    : "text-blue-900/70 hover:text-blue-900",
            )}
            id={toTabId(tab)}
            onClick={() => onSelect(tab)}
            onKeyDown={handleKeyDown}
            role="tab"
            tabIndex={isActive ? 0 : -1}
            type="button"
        >
            {label}
        </button>
    );
}

/**
 * The landing page's register search: a tab strip over two panels the caller
 * supplies. The panels come from the two public read-model modules, which may
 * not import one another, so the shell that holds them lives here and is
 * composed in `src/app` instead.
 *
 * Both panels stay mounted and the inactive one is hidden, so switching tabs
 * keeps whatever the visitor had already typed on the other.
 */
export function PublicRegisterLandingSearch({
    proceduresPanel,
    concessionsPanel,
}: {
    readonly proceduresPanel: React.ReactNode;
    readonly concessionsPanel: React.ReactNode;
}) {
    const t = useTranslator();
    const [activeTab, setActiveTab] = useState<SearchTab>(searchTab.procedures);
    const labels = str.core.publicRegisterSearch;

    return (
        <section className="w-full max-w-115 rounded-lg">
            <div
                aria-label={t(labels.tabsLabel)}
                className="flex gap-1 p-1 bg-blacks-50"
                role="tablist"
            >
                <SearchTabButton
                    isActive={activeTab === searchTab.procedures}
                    label={t(labels.proceduresTab)}
                    onSelect={setActiveTab}
                    tab={searchTab.procedures}
                />
                <SearchTabButton
                    isActive={activeTab === searchTab.concessions}
                    label={t(labels.concessionsTab)}
                    onSelect={setActiveTab}
                    tab={searchTab.concessions}
                />
            </div>

            {/* The `hidden` attribute alone would lose to `display: grid`, so
                the class carries the hiding and the attribute the semantics. */}
            <div
                aria-labelledby={toTabId(searchTab.procedures)}
                className={cn(
                    "grid gap-4 p-6 sm:grid-cols-2",
                    activeTab === searchTab.procedures ? "" : "hidden",
                )}
                hidden={activeTab !== searchTab.procedures}
                id={toPanelId(searchTab.procedures)}
                role="tabpanel"
            >
                {proceduresPanel}
            </div>
            <div
                aria-labelledby={toTabId(searchTab.concessions)}
                className={cn(
                    "grid gap-4 p-6 sm:grid-cols-2",
                    activeTab === searchTab.concessions ? "" : "hidden",
                )}
                hidden={activeTab !== searchTab.concessions}
                id={toPanelId(searchTab.concessions)}
                role="tabpanel"
            >
                {concessionsPanel}
            </div>
        </section>
    );
}
