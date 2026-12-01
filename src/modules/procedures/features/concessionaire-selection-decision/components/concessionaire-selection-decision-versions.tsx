"use client";

import { useMemo } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";
import { toDecisionDocumentVersions } from "@/components/signed-documents/decision-document-versions";
import { DecisionVersionSection } from "@/components/signed-documents/decision-version-section";
import { useDecisionDocumentActions } from "@/components/signed-documents/use-decision-document-actions";
import {
    DecisionSignedUpload,
    SignedDecisionDownloadButton,
} from "../../../components/decision-signed-upload";
import { DecisionSigningSection } from "../../../components/decision-signing-section";
import { ProcedureManagementPointer } from "../../../components/procedure-management-pointer";
import { ProcedureStatus } from "../../procedure/domain/procedure-status";
import { generateConcessionaireSelectionDecisionDocumentAction } from "../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";
import { getConcessionaireSelectionDecisionDocumentDownloadUrlAction } from "../application/get-concessionaire-selection-decision-document-download-url/get-concessionaire-selection-decision-document-download-url.action";
import type { ConcessionaireSelectionDecisionView } from "../application/get-concessionaire-selection-decision-view/get-concessionaire-selection-decision-view";
import { getSignedConcessionaireSelectionDecisionDownloadUrlAction } from "../application/get-signed-concessionaire-selection-decision-download-url/get-signed-concessionaire-selection-decision-download-url.action";
import { signConcessionaireSelectionDecisionAction } from "../application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision.action";
import { ConcessionaireSelectionDecisionDocumentStatus } from "../domain/concessionaire-selection-decision-document-status";
import { ConcessionaireSelectionDecisionStatus } from "../domain/concessionaire-selection-decision-status";
import {
    signedConcessionaireSelectionDecisionAllowedContentTypes,
    signedConcessionaireSelectionDecisionMaxSizeBytes,
} from "../domain/signed-concessionaire-selection-decision-document";

export function ConcessionaireSelectionDecisionVersions({
    view,
}: {
    readonly view: ConcessionaireSelectionDecisionView;
}) {
    const { decision, documents } = view;
    const { isPending, generate, download } = useDecisionDocumentActions();

    const isProcedureTerminated =
        view.procedure.status === ProcedureStatus.Terminated;

    const versions = useMemo(
        () =>
            toDecisionDocumentVersions(
                documents,
                ConcessionaireSelectionDecisionDocumentStatus.Active,
            ),
        [documents],
    );

    const isSignatureVersionOutdated =
        decision.status ===
            ConcessionaireSelectionDecisionStatus.ReadyForDownload &&
        documents.length > 0;

    return (
        <div className="grid gap-4">
            {isSignatureVersionOutdated && (
                <NkrMessage
                    description={
                        str.procedures.decision.dataReset
                            .signatureRegenerateNotice
                    }
                    variant="warning"
                />
            )}

            <DecisionVersionSection
                canGenerate={!decision.isSigned && !isProcedureTerminated}
                hideGenerate={decision.isSigned || isProcedureTerminated}
                isPending={isPending}
                onDownloadAction={(concessionaireSelectionDecisionDocumentId) =>
                    download(() =>
                        getConcessionaireSelectionDecisionDocumentDownloadUrlAction(
                            { concessionaireSelectionDecisionDocumentId },
                        ),
                    )
                }
                onGenerateAction={() =>
                    generate(() =>
                        generateConcessionaireSelectionDecisionDocumentAction({
                            concessionaireSelectionDecisionId: decision.id,
                        }),
                    )
                }
                titleKeyword={str.procedures.decision.versions.forSigning}
                versions={versions}
            />

            <DecisionSigningSection
                downloadButton={
                    decision.isSigned &&
                    decision.signedDocumentId && (
                        <SignedDecisionDownloadButton
                            onResolveUrlAction={() =>
                                getSignedConcessionaireSelectionDecisionDownloadUrlAction(
                                    {
                                        concessionaireSelectionDecisionId:
                                            decision.id,
                                    },
                                )
                            }
                        />
                    )
                }
            >
                <DecisionSignedUpload
                    allowedContentTypes={
                        signedConcessionaireSelectionDecisionAllowedContentTypes
                    }
                    canSign={
                        decision.status ===
                            ConcessionaireSelectionDecisionStatus.ReadyForSign &&
                        !isProcedureTerminated
                    }
                    decisionDate={decision.decisionDate}
                    decisionId={decision.id}
                    decisionNumber={decision.decisionNumber}
                    isSigned={decision.isSigned}
                    maxSizeBytes={
                        signedConcessionaireSelectionDecisionMaxSizeBytes
                    }
                    onSignAction={(input) =>
                        signConcessionaireSelectionDecisionAction({
                            concessionaireSelectionDecisionId: decision.id,
                            ...input,
                        })
                    }
                />
            </DecisionSigningSection>

            {decision.isSigned && (
                <CompletionNotice
                    organizationId={view.procedure.concedentOrganizationId}
                    procedureId={view.procedure.id}
                    status={view.procedure.status}
                />
            )}
        </div>
    );
}

// The signed decision is the precondition of completing the procedure, which
// happens on the management page; here the user is only told where to go, or
// why the procedure can no longer be completed.
function CompletionNotice({
    organizationId,
    procedureId,
    status,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly status: ProcedureStatus;
}) {
    const t = useTranslator();

    switch (status) {
        case ProcedureStatus.Open:
            return (
                <ProcedureManagementPointer
                    descriptionKeyword={
                        str.procedures.management.pointerComplete
                    }
                    organizationId={organizationId}
                    procedureId={procedureId}
                />
            );
        case ProcedureStatus.Completed:
            return (
                <p className="text-sm text-muted-foreground">
                    {t(
                        str.procedures.concessionaireSelectionDecision.complete
                            .alreadyCompleted,
                    )}
                </p>
            );
        case ProcedureStatus.Terminated:
            return (
                <p className="text-sm text-muted-foreground">
                    {t(
                        str.procedures.concessionaireSelectionDecision.complete
                            .procedureTerminated,
                    )}
                </p>
            );
        default:
            return null;
    }
}
