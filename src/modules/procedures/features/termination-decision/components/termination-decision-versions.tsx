"use client";

import { str } from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";
import { toDecisionDocumentVersions } from "@/components/signed-documents/decision-document-versions";
import { decisionGenerateAvailability } from "@/components/signed-documents/decision-generate-availability";
import { DecisionVersionSection } from "@/components/signed-documents/decision-version-section";
import { useDecisionDocumentActions } from "@/components/signed-documents/use-decision-document-actions";
import {
    DecisionSignedUpload,
    SignedDecisionDownloadButton,
} from "../../../components/decision-signed-upload";
import { DecisionSigningSection } from "../../../components/decision-signing-section";
import { ProcedureManagementPointer } from "../../../components/procedure-management-pointer";
import { ProcedureStatus } from "../../procedure/domain/procedure-status";
import { generateTerminationDecisionDocumentAction } from "../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { getSignedTerminationDecisionDownloadUrlAction } from "../application/get-signed-termination-decision-download-url/get-signed-termination-decision-download-url.action";
import { getTerminationDecisionDocumentDownloadUrlAction } from "../application/get-termination-decision-document-download-url/get-termination-decision-document-download-url.action";
import type { TerminationDecisionView } from "../application/get-termination-decision-view/get-termination-decision-view";
import { signTerminationDecisionAction } from "../application/sign-termination-decision/sign-termination-decision.action";
import {
    signedTerminationDecisionAllowedContentTypes,
    signedTerminationDecisionMaxSizeBytes,
} from "../domain/signed-termination-decision-document";
import { TerminationDecisionDocumentStatus } from "../domain/termination-decision-document-status";
import { TerminationDecisionDocumentType } from "../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../domain/termination-decision-status";
import { TerminationDecisionApprovalActForm } from "./termination-decision-approval-act-form";
import { terminationDecisionDocumentTypeKeyword } from "./termination-decision-keywords";

const documentTypesInOrder = [
    TerminationDecisionDocumentType.CouncilApproval,
    TerminationDecisionDocumentType.ConcedentSignature,
] as const;

function generateAvailability(
    status: TerminationDecisionStatus,
    type: TerminationDecisionDocumentType,
    isProcedureCompleted: boolean,
) {
    const isConcedentSignature =
        type === TerminationDecisionDocumentType.ConcedentSignature;

    return decisionGenerateAvailability({
        // A completed procedure can never be terminated again, so the block is
        // as permanent as a signed decision and the button is dropped the same
        // way.
        isSigned:
            status === TerminationDecisionStatus.Signed || isProcedureCompleted,
        isBlocked: isConcedentSignature
            ? status !== TerminationDecisionStatus.Approved &&
              status !== TerminationDecisionStatus.ReadyForSign
            : status === TerminationDecisionStatus.Draft,
        blockedHint: isConcedentSignature
            ? str.procedures.errors.terminationDecisionNotApproved
            : str.procedures.errors.terminationDecisionNotReadyForApproval,
    });
}

export function TerminationDecisionVersions({
    view,
}: {
    readonly view: TerminationDecisionView;
}) {
    const { decision, documents } = view;
    const { isPending, generate, download } = useDecisionDocumentActions();

    const isProcedureCompleted =
        view.procedure.status === ProcedureStatus.Completed;

    const signedSectionVisible =
        decision.status === TerminationDecisionStatus.Approved ||
        decision.status === TerminationDecisionStatus.ReadyForSign ||
        decision.status === TerminationDecisionStatus.Signed;

    const isApprovalVersionOutdated =
        decision.status === TerminationDecisionStatus.ReadyForApproval &&
        documents.some(
            (document) =>
                document.type ===
                TerminationDecisionDocumentType.CouncilApproval,
        );

    return (
        <div className="grid gap-4">
            {isApprovalVersionOutdated && (
                <NkrMessage
                    description={
                        str.procedures.decision.dataReset
                            .approvalRegenerateNotice
                    }
                    variant="warning"
                />
            )}

            {documentTypesInOrder.map((type) => {
                const availability = generateAvailability(
                    decision.status,
                    type,
                    isProcedureCompleted,
                );

                return (
                    <DecisionVersionSection
                        canGenerate={availability.canGenerate}
                        generateBlockedHint={availability.blockedHint}
                        hideGenerate={availability.hideGenerate}
                        isPending={isPending}
                        key={type}
                        onDownloadAction={(terminationDecisionDocumentId) =>
                            download(() =>
                                getTerminationDecisionDocumentDownloadUrlAction(
                                    { terminationDecisionDocumentId },
                                ),
                            )
                        }
                        onGenerateAction={() =>
                            generate(() =>
                                generateTerminationDecisionDocumentAction({
                                    terminationDecisionId: decision.id,
                                    type,
                                }),
                            )
                        }
                        titleKeyword={terminationDecisionDocumentTypeKeyword(
                            type,
                            view.concedentType,
                        )}
                        versions={toDecisionDocumentVersions(
                            documents.filter(
                                (document) => document.type === type,
                            ),
                            TerminationDecisionDocumentStatus.Active,
                        )}
                    >
                        {type ===
                            TerminationDecisionDocumentType.CouncilApproval && (
                            <TerminationDecisionApprovalActForm
                                decision={decision}
                                disabled={
                                    isProcedureCompleted ||
                                    (decision.status !==
                                        TerminationDecisionStatus.SentForApproval &&
                                        decision.status !==
                                            TerminationDecisionStatus.Approved &&
                                        decision.status !==
                                            TerminationDecisionStatus.ReadyForSign)
                                }
                            />
                        )}
                    </DecisionVersionSection>
                );
            })}

            {signedSectionVisible && (
                <DecisionSigningSection
                    downloadButton={
                        decision.status === TerminationDecisionStatus.Signed &&
                        decision.signedTerminationDecisionDocumentId && (
                            <SignedDecisionDownloadButton
                                onResolveUrlAction={() =>
                                    getSignedTerminationDecisionDownloadUrlAction(
                                        { terminationDecisionId: decision.id },
                                    )
                                }
                            />
                        )
                    }
                >
                    <DecisionSignedUpload
                        allowedContentTypes={
                            signedTerminationDecisionAllowedContentTypes
                        }
                        canSign={
                            decision.status ===
                                TerminationDecisionStatus.ReadyForSign &&
                            !isProcedureCompleted
                        }
                        decisionDate={decision.decisionDate}
                        decisionId={decision.id}
                        decisionNumber={decision.decisionNumber}
                        isSigned={
                            decision.status === TerminationDecisionStatus.Signed
                        }
                        maxSizeBytes={signedTerminationDecisionMaxSizeBytes}
                        onSignAction={(input) =>
                            signTerminationDecisionAction({
                                terminationDecisionId: decision.id,
                                ...input,
                            })
                        }
                    />
                </DecisionSigningSection>
            )}

            {view.canTerminateProcedure && (
                <ProcedureManagementPointer
                    descriptionKeyword={
                        str.procedures.management.pointerTerminate
                    }
                    organizationId={view.procedure.concedentOrganizationId}
                    procedureId={view.procedure.id}
                />
            )}
        </div>
    );
}
