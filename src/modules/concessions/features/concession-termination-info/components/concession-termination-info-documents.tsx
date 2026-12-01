"use client";

import { useMemo } from "react";

import { str } from "@/building-blocks/application/localization-client";
import { toDecisionDocumentVersions } from "@/components/signed-documents/decision-document-versions";
import { decisionGenerateAvailability } from "@/components/signed-documents/decision-generate-availability";
import { DecisionVersionSection } from "@/components/signed-documents/decision-version-section";
import { useDecisionDocumentActions } from "@/components/signed-documents/use-decision-document-actions";
import { generateConcessionTerminationInfoDocumentAction } from "../application/generate-concession-termination-info-document/generate-concession-termination-info-document.action";
import { getConcessionTerminationInfoDocumentDownloadUrlAction } from "../application/get-concession-termination-info-document-download-url/get-concession-termination-info-document-download-url.action";
import type {
    ConcessionTerminationInfoDocumentView,
    ConcessionTerminationInfoRecordView,
} from "../application/get-concession-termination-info-view/get-concession-termination-info-view";
import { ConcessionTerminationInfoDocumentStatus } from "../domain/concession-termination-info-document-status";
import { ConcessionTerminationInfoStatus } from "../domain/concession-termination-info-status";
import { ConcessionTerminationInfoSigningSection } from "./concession-termination-info-signing-section";

export function ConcessionTerminationInfoDocuments({
    terminationInfo,
    documents,
}: {
    readonly terminationInfo: ConcessionTerminationInfoRecordView;
    readonly documents: readonly ConcessionTerminationInfoDocumentView[];
}) {
    const { isPending, generate, download } = useDecisionDocumentActions();

    const versions = useMemo(
        () =>
            toDecisionDocumentVersions(
                documents,
                ConcessionTerminationInfoDocumentStatus.Active,
            ),
        [documents],
    );

    const availability = decisionGenerateAvailability({
        isSigned:
            terminationInfo.status ===
            ConcessionTerminationInfoStatus.Published,
        isBlocked:
            terminationInfo.status === ConcessionTerminationInfoStatus.Signed,
        blockedHint:
            str.concessions.errors
                .concessionTerminationInfoSignedDocumentAttached,
    });

    return (
        <div className="grid gap-4">
            <DecisionVersionSection
                canGenerate={availability.canGenerate}
                generateBlockedHint={availability.blockedHint}
                hideGenerate={availability.hideGenerate}
                isPending={isPending}
                onDownloadAction={(terminationInfoDocumentId) =>
                    download(() =>
                        getConcessionTerminationInfoDocumentDownloadUrlAction({
                            terminationInfoDocumentId,
                        }),
                    )
                }
                onGenerateAction={() =>
                    generate(() =>
                        generateConcessionTerminationInfoDocumentAction({
                            terminationInfoId: terminationInfo.id,
                        }),
                    )
                }
                titleKeyword={
                    str.concessions.terminationInfo.documents.versionsTitle
                }
                versions={versions}
            />

            <ConcessionTerminationInfoSigningSection
                terminationInfo={terminationInfo}
            />
        </div>
    );
}
