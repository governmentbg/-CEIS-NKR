"use client";

import { useState } from "react";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { NkrMessage } from "@/components/common/nkr-message";
import { toDecisionDocumentVersions } from "@/components/signed-documents/decision-document-versions";
import { decisionGenerateAvailability } from "@/components/signed-documents/decision-generate-availability";
import { DecisionVersionSection } from "@/components/signed-documents/decision-version-section";
import { useDecisionDocumentActions } from "@/components/signed-documents/use-decision-document-actions";
import { councilApprovalDocumentTypeKeyword } from "../../../components/decision-council-approval-keyword";
import { DecisionPublicationRequiredDialog } from "../../../components/decision-publication-required-dialog";
import {
    DecisionSignedUpload,
    SignedDecisionArchiveDownloadButton,
} from "../../../components/decision-signed-upload";
import { DecisionSigningSection } from "../../../components/decision-signing-section";
import { generateOpeningDecisionDocumentAction } from "../application/generate-opening-decision-document/generate-opening-decision-document.action";
import type { OpeningDecisionView } from "../application/get-opening-decision-view/get-opening-decision-view";
import { signOpeningDecisionAction } from "../application/sign-opening-decision/sign-opening-decision.action";
import { OpeningDecisionDocumentStatus } from "../domain/opening-decision-document-status";
import { OpeningDecisionDocumentType } from "../domain/opening-decision-document-type";
import { OpeningDecisionStatus } from "../domain/opening-decision-status";
import {
    signedDecisionAllowedContentTypes,
    signedDecisionMaxSizeBytes,
} from "../domain/signed-decision-document";
import { OpeningDecisionApprovalActForm } from "./opening-decision-approval-act-form";

const documentTypesInOrder = [
    OpeningDecisionDocumentType.PreliminaryControl,
    OpeningDecisionDocumentType.CouncilApproval,
    OpeningDecisionDocumentType.ConcedentSignature,
] as const;

function visibleDocumentTypes(
    isForProcedureAboveEuropeanThreshold: boolean,
): readonly OpeningDecisionDocumentType[] {
    if (isForProcedureAboveEuropeanThreshold) {
        return documentTypesInOrder;
    }

    return documentTypesInOrder.filter(
        (type) => type !== OpeningDecisionDocumentType.PreliminaryControl,
    );
}

function documentTypeKeyword(
    type: OpeningDecisionDocumentType,
    concedentType: ConcedentType,
): Keyword {
    switch (type) {
        case OpeningDecisionDocumentType.PreliminaryControl:
            return str.procedures.decision.versions.types.preliminaryControl;
        case OpeningDecisionDocumentType.CouncilApproval:
            return councilApprovalDocumentTypeKeyword(concedentType);
        case OpeningDecisionDocumentType.ConcedentSignature:
            return str.procedures.decision.versions.types.concedentSignature;
    }
}

function generateAvailability(
    status: OpeningDecisionStatus,
    type: OpeningDecisionDocumentType,
) {
    const isConcedentSignature =
        type === OpeningDecisionDocumentType.ConcedentSignature;

    return decisionGenerateAvailability({
        isSigned: status === OpeningDecisionStatus.Signed,
        isBlocked: isConcedentSignature
            ? status !== OpeningDecisionStatus.Approved &&
              status !== OpeningDecisionStatus.ReadyForSign
            : status === OpeningDecisionStatus.Draft,
        blockedHint: isConcedentSignature
            ? str.procedures.errors.openingDecisionNotApproved
            : str.procedures.errors.openingDecisionNotReadyForApproval,
    });
}

export function OpeningDecisionVersions({
    view,
}: {
    readonly view: OpeningDecisionView;
}) {
    const { decision, documents, procedure, concedentType, hasPublication } =
        view;
    const { isPending, generate, downloadArchive } =
        useDecisionDocumentActions();
    const [isPublicationRequiredOpen, setIsPublicationRequiredOpen] =
        useState(false);
    const procedureBasePath = `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`;
    const decisionBasePath = `${procedureBasePath}/opening-decision`;

    const signedSectionVisible =
        decision.status === OpeningDecisionStatus.Approved ||
        decision.status === OpeningDecisionStatus.ReadyForSign ||
        decision.status === OpeningDecisionStatus.Signed;

    const isApprovalVersionOutdated =
        decision.status === OpeningDecisionStatus.ReadyForApproval &&
        documents.some(
            (document) =>
                document.type === OpeningDecisionDocumentType.CouncilApproval,
        );

    return (
        <div className="grid gap-4">
            {!hasPublication && (
                <NkrMessage
                    description={
                        str.procedures.decision.versions.publicationMissing
                    }
                    variant="warning"
                />
            )}

            {isApprovalVersionOutdated && (
                <NkrMessage
                    description={
                        str.procedures.decision.dataReset
                            .approvalRegenerateNotice
                    }
                    variant="warning"
                />
            )}

            {visibleDocumentTypes(
                decision.isForProcedureAboveEuropeanThreshold,
            ).map((type) => {
                const availability = generateAvailability(
                    decision.status,
                    type,
                );

                return (
                    <DecisionVersionSection
                        canGenerate={availability.canGenerate}
                        generateBlockedHint={availability.blockedHint}
                        hideGenerate={availability.hideGenerate}
                        isPending={isPending}
                        key={type}
                        onDownloadAction={(openingDecisionDocumentId) =>
                            downloadArchive(
                                `${decisionBasePath}/documents/${openingDecisionDocumentId}/download`,
                            )
                        }
                        onGenerateAction={() => {
                            if (!hasPublication) {
                                setIsPublicationRequiredOpen(true);
                                return;
                            }

                            generate(() =>
                                generateOpeningDecisionDocumentAction({
                                    openingDecisionId: decision.id,
                                    type,
                                }),
                            );
                        }}
                        titleKeyword={documentTypeKeyword(type, concedentType)}
                        versions={toDecisionDocumentVersions(
                            documents.filter(
                                (document) => document.type === type,
                            ),
                            OpeningDecisionDocumentStatus.Active,
                        )}
                    >
                        {type ===
                            OpeningDecisionDocumentType.CouncilApproval && (
                            <OpeningDecisionApprovalActForm
                                decision={decision}
                                disabled={
                                    decision.status !==
                                        OpeningDecisionStatus.SentForApproval &&
                                    decision.status !==
                                        OpeningDecisionStatus.Approved &&
                                    decision.status !==
                                        OpeningDecisionStatus.ReadyForSign
                                }
                            />
                        )}
                    </DecisionVersionSection>
                );
            })}

            {signedSectionVisible && (
                <DecisionSigningSection
                    downloadButton={
                        decision.status === OpeningDecisionStatus.Signed &&
                        decision.signedOpeningDecisionDocumentId && (
                            <SignedDecisionArchiveDownloadButton
                                archiveUrl={`${decisionBasePath}/signed/download`}
                            />
                        )
                    }
                >
                    <DecisionSignedUpload
                        allowedContentTypes={signedDecisionAllowedContentTypes}
                        canSign={
                            decision.status ===
                            OpeningDecisionStatus.ReadyForSign
                        }
                        decisionDate={decision.decisionDate}
                        decisionId={decision.id}
                        decisionNumber={decision.decisionNumber}
                        isSigned={
                            decision.status === OpeningDecisionStatus.Signed
                        }
                        maxSizeBytes={signedDecisionMaxSizeBytes}
                        onSignAction={(input) =>
                            signOpeningDecisionAction({
                                openingDecisionId: decision.id,
                                ...input,
                            })
                        }
                    />
                </DecisionSigningSection>
            )}

            <DecisionPublicationRequiredDialog
                onOpenChangeAction={setIsPublicationRequiredOpen}
                open={isPublicationRequiredOpen}
                publicationFormHref={`${procedureBasePath}/publication-form`}
            />
        </div>
    );
}
