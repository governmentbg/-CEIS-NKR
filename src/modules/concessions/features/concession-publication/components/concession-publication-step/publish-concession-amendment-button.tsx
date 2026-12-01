"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { PublicationFormValidationReport } from "@/building-blocks/publication-forms-shared/domain";
import { NkrMessage } from "@/components/common/nkr-message";
import {
    type PublicationDestination,
    PublicationDestinationNotice,
    publicationDestinationDescription,
} from "@/components/common/publication-step/publication-destination-notice";
import { PublicationFormValidationIssues } from "@/components/common/publication-step/publication-form-validation-issues";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { publishConcessionAmendmentAction } from "../../../concession/application/publish-concession-amendment/publish-concession-amendment.action";
import { amendmentMergeNoticeQuery } from "./amendment-merge-notice-query";

export function PublishConcessionAmendmentButton({
    canPublish,
    concessionId,
    destination,
    isEnrichmentWorkingCopy,
    isLotForm,
    organizationId,
}: {
    readonly canPublish: boolean;
    readonly concessionId: string;
    readonly destination: PublicationDestination | null;
    readonly isEnrichmentWorkingCopy: boolean;
    readonly isLotForm: boolean;
    readonly organizationId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    const copy = str.concessions.publication.amendmentPublishing;
    const enrichmentCopy = str.common.migratedRecord.enrichment;
    const publishKeyword = isEnrichmentWorkingCopy
        ? enrichmentCopy.finalise
        : copy.publish;
    const publishingKeyword = isEnrichmentWorkingCopy
        ? enrichmentCopy.finalising
        : copy.publishing;

    function publish() {
        startTransition(async () => {
            const result = await publishConcessionAmendmentAction({
                concessionId,
            });

            setIsDialogOpen(false);

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (result.value.outcome === "validationFailed") {
                setReport(result.value.validationReport);
                toast.error(
                    t(
                        isLotForm
                            ? str.concessions.publication.lotForm.invalid
                            : str.concessions.publication.invalid,
                    ),
                );
                return;
            }

            setReport(null);

            if (result.value.outcome === "notReadyToPublish") {
                // The checklist was rendered from a stale read: re-render it so
                // the operator sees which step regressed.
                toast.error(t(copy.blockedDescription));
                router.refresh();
                return;
            }

            // A notice awaiting its Държавен вестник issue has merged nothing
            // yet: the amendment still owes the step that publishes it, so the
            // operator stays on it and the publish step re-renders as the panel
            // that collects the issue.
            if (result.value.awaitsGazetteConfirmation) {
                toast.success(t(copy.submittedAwaitingGazette));
                router.refresh();
                return;
            }

            toast.success(t(copy.published));
            router.push(
                `/concedent/${organizationId}/concessions/${result.value.originalConcessionId}?${amendmentMergeNoticeQuery}`,
            );
        });
    }

    function handleOpenChange(next: boolean) {
        if (!next && isPending) {
            return;
        }
        setIsDialogOpen(next);
    }

    return (
        <div className="flex flex-col gap-4">
            {!canPublish && (
                <NkrMessage
                    description={copy.blockedDescription}
                    title={copy.blockedTitle}
                    variant="warning"
                />
            )}
            {report && report.issues.length > 0 && (
                <PublicationFormValidationIssues report={report} />
            )}
            {destination && (
                <PublicationDestinationNotice
                    copy={copy}
                    destination={destination}
                />
            )}
            <div>
                <Button
                    color="orange"
                    disabled={isPending || !canPublish}
                    onClick={() => setIsDialogOpen(true)}
                >
                    {t(isPending ? publishingKeyword : publishKeyword)}
                </Button>
            </div>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                className="sm:max-w-md"
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? publishingKeyword
                        : publishKeyword,
                    onClick: publish,
                }}
                description={copy.confirmDescription}
                keywords={
                    destination
                        ? [publicationDestinationDescription(copy, destination)]
                        : []
                }
                onOpenChangeAction={handleOpenChange}
                open={isDialogOpen}
                title={copy.confirmTitle}
            />
        </div>
    );
}
