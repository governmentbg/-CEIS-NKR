"use client";

import type { ReactNode } from "react";

import { str } from "@/building-blocks/application/localization-client";
import {
    type NkrTab,
    NkrTabStrip,
    tabElementId,
    tabPanelElementId,
    useTabQueryParam,
} from "@/components/common/nkr-tab-strip";

type TabId = "closing" | "procedures";

const tabIdPrefix = "procedure-batch";

const tabs: ReadonlyArray<NkrTab<TabId>> = [
    { id: "closing", label: str.procedures.batch.closingTab },
    { id: "procedures", label: str.procedures.batch.proceduresTitle },
];

// The panels are rendered on the server and handed in whole; only the active
// one is mounted, as the other tabbed procedure pages do.
export function ProcedureBatchTabs({
    closingPanel,
    proceduresPanel,
}: {
    readonly closingPanel: ReactNode;
    readonly proceduresPanel: ReactNode;
}) {
    const { activeTabId, selectTab } = useTabQueryParam<TabId>({
        tabIds: tabs.map((tab) => tab.id),
        defaultTabId: "closing",
    });

    return (
        <div className="flex flex-col gap-6">
            <NkrTabStrip
                activeTabId={activeTabId}
                ariaLabel={str.procedures.detail.steps.batchTitle}
                idPrefix={tabIdPrefix}
                onSelectAction={selectTab}
                tabs={tabs}
            />
            <div
                aria-labelledby={tabElementId(tabIdPrefix, activeTabId)}
                id={tabPanelElementId(tabIdPrefix, activeTabId)}
                role="tabpanel"
            >
                {activeTabId === "closing" ? closingPanel : proceduresPanel}
            </div>
        </div>
    );
}
