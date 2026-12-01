"use client";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    NkrTabStrip,
    tabElementId,
    tabPanelElementId,
    useTabQueryParam,
} from "@/components/common/nkr-tab-strip";
import { Badge } from "@/components/ui/badge";

type DecisionStepsTab<TTabId extends string> = {
    readonly id: TTabId;
    readonly label: Keyword;
    readonly unlocked: boolean;
};

type DecisionStepsShellProps<TTabId extends string> = {
    readonly statusKeyword: Keyword;
    readonly headerActions?: React.ReactNode;
    readonly ariaLabel: Keyword;
    readonly idPrefix: string;
    readonly tabs: ReadonlyArray<DecisionStepsTab<TTabId>>;
    readonly defaultTabId: TTabId;
    /** WAI-ARIA recommends a focusable tabpanel; opt in per decision flow. */
    readonly focusablePanel?: boolean;
    readonly children: (activeTabId: TTabId) => React.ReactNode;
};

function DecisionStepsShell<TTabId extends string>({
    statusKeyword,
    headerActions,
    ariaLabel,
    idPrefix,
    tabs,
    defaultTabId,
    focusablePanel = false,
    children,
}: DecisionStepsShellProps<TTabId>) {
    const t = useTranslator();

    const { activeTabId, selectTab } = useTabQueryParam<TTabId>({
        tabIds: tabs.map((tab) => tab.id),
        defaultTabId,
    });

    const activeTabUnlocked =
        tabs.find((tab) => tab.id === activeTabId)?.unlocked ?? false;

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">
                        {t(str.signedDocuments.statusLabel)}
                    </span>
                    <Badge variant="secondary">{t(statusKeyword)}</Badge>
                </div>
                {headerActions}
            </div>

            <NkrTabStrip
                activeTabId={activeTabId}
                ariaLabel={ariaLabel}
                idPrefix={idPrefix}
                onSelectAction={selectTab}
                tabs={tabs}
            />

            <div
                aria-labelledby={tabElementId(idPrefix, activeTabId)}
                id={tabPanelElementId(idPrefix, activeTabId)}
                role="tabpanel"
                tabIndex={focusablePanel ? 0 : undefined}
            >
                {activeTabUnlocked ? (
                    children(activeTabId)
                ) : (
                    <p className="text-sm text-muted-foreground">
                        {t(str.signedDocuments.versions.lockedHint)}
                    </p>
                )}
            </div>
        </div>
    );
}

export type { DecisionStepsTab };
export { DecisionStepsShell };
