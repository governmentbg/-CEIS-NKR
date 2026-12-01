"use client";

import { str } from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";
import {
    DecisionStepsShell,
    type DecisionStepsTab,
} from "@/components/signed-documents/decision-steps-shell";
import type {
    ConcessionTerminationInfoDocumentView,
    ConcessionTerminationInfoRecordView,
} from "../application/get-concession-termination-info-view/get-concession-termination-info-view";
import type { ConcessionTerminationInfoConcessionSummary } from "../documents/concession-termination-info-document-content";
import { ConcessionTerminationInfoStatus } from "../domain/concession-termination-info-status";
import { ConcessionTerminationInfoDataForm } from "./concession-termination-info-data-form";
import { ConcessionTerminationInfoDeleteAction } from "./concession-termination-info-delete-action";
import { ConcessionTerminationInfoDocuments } from "./concession-termination-info-documents";
import { terminationInfoStatusKeyword } from "./concession-termination-info-keywords";

type TabId = "data" | "documents";

const terminationInfoKeywords = str.concessions.terminationInfo;

export function ConcessionTerminationInfoSteps({
    terminationInfo,
    documents,
    concessionSummary,
    signatureTitle,
}: {
    readonly terminationInfo: ConcessionTerminationInfoRecordView;
    readonly documents: readonly ConcessionTerminationInfoDocumentView[];
    readonly concessionSummary: ConcessionTerminationInfoConcessionSummary;
    readonly signatureTitle: string | null;
}) {
    const isPublished =
        terminationInfo.status === ConcessionTerminationInfoStatus.Published;
    const isSigned =
        terminationInfo.status === ConcessionTerminationInfoStatus.Signed;

    const tabs: ReadonlyArray<DecisionStepsTab<TabId>> = [
        {
            id: "data",
            label: terminationInfoKeywords.tabs.data,
            unlocked: true,
        },
        {
            id: "documents",
            label: terminationInfoKeywords.tabs.documents,
            unlocked:
                terminationInfo.status !==
                ConcessionTerminationInfoStatus.Draft,
        },
    ];

    return (
        <DecisionStepsShell
            ariaLabel={terminationInfoKeywords.title}
            defaultTabId={isPublished ? "documents" : "data"}
            headerActions={
                !isPublished && (
                    <ConcessionTerminationInfoDeleteAction
                        terminationInfoId={terminationInfo.id}
                    />
                )
            }
            idPrefix="concession-termination-info"
            statusKeyword={terminationInfoStatusKeyword[terminationInfo.status]}
            tabs={tabs}
        >
            {(activeTabId) => (
                <>
                    {activeTabId === "data" && (
                        <div className="grid gap-6">
                            {isSigned && (
                                <NkrMessage
                                    description={
                                        str.concessions.errors
                                            .concessionTerminationInfoSignedDocumentAttached
                                    }
                                    variant="warning"
                                />
                            )}
                            <ConcessionTerminationInfoDataForm
                                concessionSummary={concessionSummary}
                                disabled={isPublished || isSigned}
                                signatureTitle={signatureTitle}
                                terminationInfo={terminationInfo}
                            />
                        </div>
                    )}
                    {activeTabId === "documents" && (
                        <ConcessionTerminationInfoDocuments
                            documents={documents}
                            terminationInfo={terminationInfo}
                        />
                    )}
                </>
            )}
        </DecisionStepsShell>
    );
}
