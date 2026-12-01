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
import { publishProcedureAmendmentAction } from "../../../procedure/application/publish-procedure-amendment/publish-procedure-amendment.action";
import { amendmentMergeNoticeQuery } from "./amendment-merge-notice-query";

export function PublishProcedureAmendmentButton({
    canPublish,
    destination,
    organizationId,
    procedureId,
}: {
    readonly canPublish: boolean;
    readonly destination: PublicationDestination;
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    const copy = str.procedures.publication.amendmentPublishing;

    function publish() {
        startTransition(async () => {
            const result = await publishProcedureAmendmentAction({
                procedureId,
            });

            setIsDialogOpen(false);

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (result.value.outcome === "validationFailed") {
                setReport(result.value.validationReport);
                toast.error(t(str.procedures.publication.invalid));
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

            // A corrigendum awaiting its Държавен вестник issue has merged
            // nothing yet: the amendment is still editable and still owes the
            // step that publishes it, so the operator stays on it and the
            // publish step re-renders as the panel that collects the issue.
            if (result.value.awaitsGazetteConfirmation) {
                toast.success(t(copy.submittedAwaitingGazette));
                router.refresh();
                return;
            }

            toast.success(t(copy.published));
            router.push(
                `/concedent/${organizationId}/procedures/${result.value.originalProcedureId}?${amendmentMergeNoticeQuery}`,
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
            <PublicationDestinationNotice
                copy={copy}
                destination={destination}
            />
            <div>
                <Button
                    color="orange"
                    disabled={isPending || !canPublish}
                    onClick={() => setIsDialogOpen(true)}
                >
                    {t(isPending ? copy.publishing : copy.publish)}
                </Button>
            </div>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending ? copy.publishing : copy.publish,
                    onClick: publish,
                }}
                description={copy.confirmDescription}
                keywords={[
                    publicationDestinationDescription(copy, destination),
                ]}
                onOpenChangeAction={handleOpenChange}
                open={isDialogOpen}
                title={copy.confirmTitle}
            />
        </div>
    );
}
