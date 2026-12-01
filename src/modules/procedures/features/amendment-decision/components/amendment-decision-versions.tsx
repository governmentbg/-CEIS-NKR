"use client";

import { useMemo, useState } from "react";

import { str } from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";
import { toDecisionDocumentVersions } from "@/components/signed-documents/decision-document-versions";
import { DecisionVersionSection } from "@/components/signed-documents/decision-version-section";
import { useDecisionDocumentActions } from "@/components/signed-documents/use-decision-document-actions";
import { DecisionPublicationRequiredDialog } from "../../../components/decision-publication-required-dialog";
import {
    DecisionSignedUpload,
    SignedDecisionArchiveDownloadButton,
} from "../../../components/decision-signed-upload";
import { DecisionSigningSection } from "../../../components/decision-signing-section";
import { generateAmendmentDecisionDocumentAction } from "../application/generate-amendment-decision-document/generate-amendment-decision-document.action";
import type { AmendmentDecisionView } from "../application/get-amendment-decision-view/get-amendment-decision-view";
import { signAmendmentDecisionAction } from "../application/sign-amendment-decision/sign-amendment-decision.action";
import { AmendmentDecisionDocumentStatus } from "../domain/amendment-decision-document-status";
import { AmendmentDecisionStatus } from "../domain/amendment-decision-status";
import {
    signedAmendmentDecisionAllowedContentTypes,
    signedAmendmentDecisionMaxSizeBytes,
} from "../domain/signed-amendment-decision-document";

export function AmendmentDecisionVersions({
    view,
}: {
    readonly view: AmendmentDecisionView;
}) {
    const {
        decision,
        documents,
        procedure,
        hasPublication,
        publicationProcedureId,
    } = view;
    const { isPending, generate, downloadArchive } =
        useDecisionDocumentActions();
    const [isPublicationRequiredOpen, setIsPublicationRequiredOpen] =
        useState(false);
    const procedureBasePath = `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`;
    const decisionBasePath = `${procedureBasePath}/amendment-decision/${decision.id}`;

    const versions = useMemo(
        () =>
            toDecisionDocumentVersions(
                documents,
                AmendmentDecisionDocumentStatus.Active,
            ),
        [documents],
    );

    const isSignatureVersionOutdated =
        decision.status === AmendmentDecisionStatus.ReadyForDownload &&
        documents.length > 0;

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
                canGenerate={!decision.isSigned}
                hideGenerate={decision.isSigned}
                isPending={isPending}
                onDownloadAction={(amendmentDecisionDocumentId) =>
                    downloadArchive(
                        `${decisionBasePath}/documents/${amendmentDecisionDocumentId}/download`,
                    )
                }
                onGenerateAction={() => {
                    if (!hasPublication) {
                        setIsPublicationRequiredOpen(true);
                        return;
                    }

                    generate(() =>
                        generateAmendmentDecisionDocumentAction({
                            amendmentDecisionId: decision.id,
                        }),
                    );
                }}
                titleKeyword={str.procedures.decision.versions.forSigning}
                versions={versions}
            />

            <DecisionSigningSection
                downloadButton={
                    decision.isSigned &&
                    decision.signedAmendmentDecisionDocumentId && (
                        <SignedDecisionArchiveDownloadButton
                            archiveUrl={`${decisionBasePath}/signed/download`}
                        />
                    )
                }
            >
                <DecisionSignedUpload
                    allowedContentTypes={
                        signedAmendmentDecisionAllowedContentTypes
                    }
                    canSign={
                        decision.status === AmendmentDecisionStatus.ReadyForSign
                    }
                    decisionDate={decision.decisionDate}
                    decisionId={decision.id}
                    decisionNumber={decision.decisionNumber}
                    isSigned={decision.isSigned}
                    maxSizeBytes={signedAmendmentDecisionMaxSizeBytes}
                    onSignAction={(input) =>
                        signAmendmentDecisionAction({
                            amendmentDecisionId: decision.id,
                            ...input,
                        })
                    }
                />
            </DecisionSigningSection>

            <DecisionPublicationRequiredDialog
                onOpenChangeAction={setIsPublicationRequiredOpen}
                open={isPublicationRequiredOpen}
                publicationFormHref={`/concedent/${procedure.concedentOrganizationId}/procedures/${publicationProcedureId}/publication-form`}
            />
        </div>
    );
}
