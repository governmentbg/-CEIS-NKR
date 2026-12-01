"use client";

import { str } from "@/building-blocks/application/localization-client";
import {
    DecisionStepsShell,
    type DecisionStepsTab,
} from "@/components/signed-documents/decision-steps-shell";
import { ProcedureStatus } from "../../procedure/domain/procedure-status";
import type { ConcessionaireSelectionDecisionView } from "../application/get-concessionaire-selection-decision-view/get-concessionaire-selection-decision-view";
import { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../domain/concessionaire-selection-decision-status";
import { ConcessionaireSelectionDecisionDataForm } from "./concessionaire-selection-decision-data-form";
import { concessionaireSelectionDecisionStatusKeyword } from "./concessionaire-selection-decision-keywords";
import { ConcessionaireSelectionDecisionVersions } from "./concessionaire-selection-decision-versions";

type TabId = "decisionData" | "documents";

const tabIdPrefix = "concessionaire-selection-decision";

const titleKeywordByKind = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        str.procedures.detail.steps.concessionaireSelectionDecisionTitle,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        str.procedures.detail.steps
            .secondRankConcessionaireSelectionDecisionTitle,
} as const;

const STATUS_RANK: Record<ConcessionaireSelectionDecisionStatus, number> = {
    [ConcessionaireSelectionDecisionStatus.Draft]: 0,
    [ConcessionaireSelectionDecisionStatus.ReadyForDownload]: 1,
    [ConcessionaireSelectionDecisionStatus.ReadyForSign]: 2,
    [ConcessionaireSelectionDecisionStatus.Signed]: 3,
};

export function ConcessionaireSelectionDecisionSteps({
    view,
}: {
    readonly view: ConcessionaireSelectionDecisionView;
}) {
    const { decision } = view;
    const isProcedureTerminated =
        view.procedure.status === ProcedureStatus.Terminated;

    const tabs: ReadonlyArray<DecisionStepsTab<TabId>> = [
        {
            id: "decisionData",
            label: str.procedures.concessionaireSelectionDecision.tabs.data,
            unlocked: true,
        },
        {
            id: "documents",
            label: str.procedures.concessionaireSelectionDecision.tabs
                .documents,
            unlocked:
                STATUS_RANK[decision.status] >=
                STATUS_RANK[
                    ConcessionaireSelectionDecisionStatus.ReadyForDownload
                ],
        },
    ];

    return (
        <DecisionStepsShell
            ariaLabel={titleKeywordByKind[decision.kind]}
            defaultTabId="decisionData"
            idPrefix={tabIdPrefix}
            statusKeyword={concessionaireSelectionDecisionStatusKeyword(
                decision.status,
            )}
            tabs={tabs}
        >
            {(activeTabId) => (
                <>
                    {activeTabId === "decisionData" && (
                        <ConcessionaireSelectionDecisionDataForm
                            decision={decision}
                            disabled={
                                decision.isSigned || isProcedureTerminated
                            }
                        />
                    )}
                    {activeTabId === "documents" && (
                        <ConcessionaireSelectionDecisionVersions view={view} />
                    )}
                </>
            )}
        </DecisionStepsShell>
    );
}
