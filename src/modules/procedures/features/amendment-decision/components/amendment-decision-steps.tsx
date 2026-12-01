"use client";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import {
    DecisionStepsShell,
    type DecisionStepsTab,
} from "@/components/signed-documents/decision-steps-shell";
import type { AmendmentDecisionView } from "../application/get-amendment-decision-view/get-amendment-decision-view";
import { AmendmentDecisionStatus } from "../domain/amendment-decision-status";
import { AmendmentDecisionDataForm } from "./amendment-decision-data-form";
import { AmendmentDecisionVersions } from "./amendment-decision-versions";

type TabId = "amendmentData" | "versions";

const tabIdPrefix = "amendment-decision";

const STATUS_RANK: Record<AmendmentDecisionStatus, number> = {
    [AmendmentDecisionStatus.Draft]: 0,
    [AmendmentDecisionStatus.ReadyForDownload]: 1,
    [AmendmentDecisionStatus.ReadyForSign]: 2,
    [AmendmentDecisionStatus.Signed]: 3,
};

function statusKeyword(status: AmendmentDecisionStatus): Keyword {
    switch (status) {
        case AmendmentDecisionStatus.Draft:
            return str.procedures.decision.amendmentStatuses.draft;
        case AmendmentDecisionStatus.ReadyForDownload:
            return str.procedures.decision.amendmentStatuses.readyForDownload;
        case AmendmentDecisionStatus.ReadyForSign:
            return str.procedures.decision.amendmentStatuses.readyForSign;
        case AmendmentDecisionStatus.Signed:
            return str.procedures.decision.amendmentStatuses.signed;
    }
}

export function AmendmentDecisionSteps({
    view,
}: {
    readonly view: AmendmentDecisionView;
}) {
    const { decision } = view;

    const tabs: ReadonlyArray<DecisionStepsTab<TabId>> = [
        {
            id: "amendmentData",
            label: str.procedures.decision.tabs.amendmentData,
            unlocked: true,
        },
        {
            id: "versions",
            label: str.procedures.decision.tabs.amendmentDocuments,
            unlocked:
                STATUS_RANK[decision.status] >=
                STATUS_RANK[AmendmentDecisionStatus.ReadyForDownload],
        },
    ];

    return (
        <DecisionStepsShell
            ariaLabel={str.procedures.detail.steps.amendmentDecisionTitle}
            defaultTabId="amendmentData"
            idPrefix={tabIdPrefix}
            statusKeyword={statusKeyword(decision.status)}
            tabs={tabs}
        >
            {(activeTabId) => (
                <>
                    {activeTabId === "amendmentData" && (
                        <AmendmentDecisionDataForm
                            decision={decision}
                            disabled={decision.isSigned}
                        />
                    )}
                    {activeTabId === "versions" && (
                        <AmendmentDecisionVersions view={view} />
                    )}
                </>
            )}
        </DecisionStepsShell>
    );
}
