"use client";

import { str } from "@/building-blocks/application/localization-client";
import {
    DecisionStepsShell,
    type DecisionStepsTab,
} from "@/components/signed-documents/decision-steps-shell";
import { ProcedureStatus } from "../../procedure/domain/procedure-status";
import type { TerminationDecisionView } from "../application/get-termination-decision-view/get-termination-decision-view";
import { TerminationDecisionStatus } from "../domain/termination-decision-status";
import { TerminationDecisionInitialDataForm } from "./termination-decision-initial-data-form";
import { terminationDecisionStatusKeyword } from "./termination-decision-keywords";
import { TerminationDecisionSignedDocument } from "./termination-decision-signed-document";
import { TerminationDecisionVersions } from "./termination-decision-versions";

type TabId = "initialData" | "versions";

const tabIdPrefix = "termination-decision";

const STATUS_RANK: Record<TerminationDecisionStatus, number> = {
    [TerminationDecisionStatus.Draft]: 0,
    [TerminationDecisionStatus.ReadyForApproval]: 1,
    [TerminationDecisionStatus.SentForApproval]: 2,
    [TerminationDecisionStatus.Approved]: 3,
    [TerminationDecisionStatus.ReadyForSign]: 4,
    [TerminationDecisionStatus.Signed]: 5,
};

// Read-only shows a predecessor's signed decision inside the repeat it opened
// (ADR 0039): nothing can be edited, generated or signed from there.
export function TerminationDecisionSteps({
    view,
    readOnly = false,
}: {
    readonly view: TerminationDecisionView;
    readonly readOnly?: boolean;
}) {
    const { decision } = view;
    const isProcedureCompleted =
        view.procedure.status === ProcedureStatus.Completed;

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
                STATUS_RANK[TerminationDecisionStatus.ReadyForApproval],
        },
    ];

    return (
        <DecisionStepsShell
            ariaLabel={
                readOnly
                    ? str.procedures.detail.steps.repeatOpeningDecisionTitle
                    : str.procedures.detail.steps.terminationDecisionTitle
            }
            defaultTabId="initialData"
            focusablePanel
            idPrefix={tabIdPrefix}
            statusKeyword={terminationDecisionStatusKeyword(decision.status)}
            tabs={tabs}
        >
            {(activeTabId) => (
                <>
                    {activeTabId === "initialData" && (
                        <TerminationDecisionInitialDataForm
                            decision={decision}
                            disabled={
                                readOnly ||
                                decision.status ===
                                    TerminationDecisionStatus.Signed ||
                                isProcedureCompleted
                            }
                            readOnly={readOnly}
                        />
                    )}
                    {activeTabId === "versions" &&
                        (readOnly ? (
                            <TerminationDecisionSignedDocument
                                decision={decision}
                            />
                        ) : (
                            <TerminationDecisionVersions view={view} />
                        ))}
                </>
            )}
        </DecisionStepsShell>
    );
}
