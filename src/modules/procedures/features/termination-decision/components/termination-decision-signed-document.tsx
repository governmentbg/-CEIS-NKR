"use client";

import {
    DecisionSignedSummary,
    SignedDecisionDownloadButton,
} from "../../../components/decision-signed-upload";
import { DecisionSigningSection } from "../../../components/decision-signing-section";
import { getSignedTerminationDecisionDownloadUrlAction } from "../application/get-signed-termination-decision-download-url/get-signed-termination-decision-download-url.action";
import type { TerminationDecisionView } from "../application/get-termination-decision-view/get-termination-decision-view";

export function TerminationDecisionSignedDocument({
    decision,
}: {
    readonly decision: TerminationDecisionView["decision"];
}) {
    return (
        <DecisionSigningSection
            downloadButton={
                decision.signedTerminationDecisionDocumentId && (
                    <SignedDecisionDownloadButton
                        onResolveUrlAction={() =>
                            getSignedTerminationDecisionDownloadUrlAction({
                                terminationDecisionId: decision.id,
                            })
                        }
                    />
                )
            }
        >
            <DecisionSignedSummary
                decisionDate={decision.decisionDate}
                decisionNumber={decision.decisionNumber}
            />
        </DecisionSigningSection>
    );
}
