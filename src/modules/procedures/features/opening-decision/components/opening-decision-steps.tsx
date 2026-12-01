"use client";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import {
    DecisionStepsShell,
    type DecisionStepsTab,
} from "@/components/signed-documents/decision-steps-shell";
import type { OpeningDecisionView } from "../application/get-opening-decision-view/get-opening-decision-view";
import { OpeningDecisionStatus } from "../domain/opening-decision-status";
import { OpeningDecisionInitialDataForm } from "./opening-decision-initial-data-form";
import { OpeningDecisionVersions } from "./opening-decision-versions";

type TabId = "initialData" | "versions";

const tabIdPrefix = "opening-decision";

const STATUS_RANK: Record<OpeningDecisionStatus, number> = {
    [OpeningDecisionStatus.Draft]: 0,
    [OpeningDecisionStatus.ReadyForApproval]: 1,
    [OpeningDecisionStatus.SentForApproval]: 2,
    [OpeningDecisionStatus.Approved]: 3,
    [OpeningDecisionStatus.ReadyForSign]: 4,
    [OpeningDecisionStatus.Signed]: 5,
};

function statusKeyword(status: OpeningDecisionStatus): Keyword {
    switch (status) {
        case OpeningDecisionStatus.Draft:
            return str.procedures.decision.statuses.draft;
        case OpeningDecisionStatus.ReadyForApproval:
            return str.procedures.decision.statuses.readyForApproval;
        case OpeningDecisionStatus.SentForApproval:
            return str.procedures.decision.statuses.sentForApproval;
        case OpeningDecisionStatus.Approved:
            return str.procedures.decision.statuses.approved;
        case OpeningDecisionStatus.ReadyForSign:
            return str.procedures.decision.statuses.readyForSign;
        case OpeningDecisionStatus.Signed:
            return str.procedures.decision.statuses.signed;
    }
}

export function OpeningDecisionSteps({
    view,
}: {
    readonly view: OpeningDecisionView;
}) {
    const { decision } = view;

    const tabs: ReadonlyArray<DecisionStepsTab<TabId>> = [
        {
            id: "initialData",
            label: str.procedures.decision.tabs.initialData,
            unlocked: true,
        },
        {
            id: "versions",
            label: str.procedures.decision.tabs.versions,
            unlocked:
                STATUS_RANK[decision.status] >=
                STATUS_RANK[OpeningDecisionStatus.ReadyForApproval],
        },
    ];

    return (
        <DecisionStepsShell
            ariaLabel={str.procedures.detail.steps.openingDecisionTitle}
            defaultTabId="initialData"
            idPrefix={tabIdPrefix}
            statusKeyword={statusKeyword(decision.status)}
            tabs={tabs}
        >
            {(activeTabId) => (
                <>
                    {activeTabId === "initialData" && (
                        <OpeningDecisionInitialDataForm
                            decision={decision}
                            disabled={
                                decision.status === OpeningDecisionStatus.Signed
                            }
                        />
                    )}
                    {activeTabId === "versions" && (
                        <OpeningDecisionVersions view={view} />
                    )}
                </>
            )}
        </DecisionStepsShell>
    );
}
